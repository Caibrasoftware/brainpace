-- New modules, repeating chores, and private notes between partners. Run once, after 0001.

-- New kinds of private record no longer need a database change.
alter table public.records drop constraint records_kind_check;
alter table public.records add constraint records_kind_check check (kind ~ '^[A-Za-z]{1,30}$');

alter table public.chores add column weekly boolean not null default false, add column done_at timestamptz;
-- A partner is someone each person chooses for themselves. Notes only pass when both have chosen each other.
alter table public.household_members add column partner uuid references auth.users on delete set null;
create table public.notes (
  id uuid primary key,
  sender uuid not null references auth.users on delete cascade,
  receiver uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('love', 'checkin')),
  body text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp(),
  seen_at timestamptz
);
create index notes_by_receiver on public.notes (receiver, created_at);
create index notes_by_sender on public.notes (sender, created_at);
alter table public.notes enable row level security;
revoke all on public.notes from anon, authenticated;

create or replace function public.household_get() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', h.id, 'name', h.name, 'me', mine.user_id, 'role', mine.role,
    'members', (select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.name, 'role', m.role) order by m.joined_at) from public.household_members m where m.household_id = h.id),
    'chores', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'assignee', c.assignee, 'day', c.day, 'weekly', c.weekly, 'done', c.now_done) order by c.now_done, c.day nulls last, c.created_at), '[]'::jsonb)
      -- A weekly chore is open again each Monday.
      from (select x.*, case when x.weekly then coalesce(x.done and x.done_at >= date_trunc('week', now()), false) else x.done end as now_done from public.chores x where x.household_id = h.id) c))
  from public.household_members mine join public.households h on h.id = mine.household_id
  where mine.user_id = public.me()
$$;

drop function public.chore_save(uuid, text, uuid, date);
create function public.chore_save(chore uuid, chore_title text, chore_assignee uuid, chore_day date, chore_weekly boolean) returns void language plpgsql security definer set search_path = '' as $$
declare home uuid := public.my_household();
begin
  if chore_assignee is not null and not exists (select 1 from public.household_members m where m.user_id = chore_assignee and m.household_id = home) then raise exception 'That person is not in your household.'; end if;
  insert into public.chores as c (id, household_id, title, assignee, day, weekly) values (chore, home, trim(chore_title), chore_assignee, chore_day, chore_weekly)
  on conflict (id) do update set title = excluded.title, assignee = excluded.assignee, day = excluded.day, weekly = excluded.weekly where c.household_id = home;
end $$;
create or replace function public.chore_done(chore uuid, is_done boolean) returns void language sql security definer set search_path = '' as $$
  update public.chores c set done = is_done, done_at = case when is_done then now() end where c.id = chore and c.household_id = public.my_household()
$$;

-- Not callable from the app: the person who has chosen me back, if anyone.
create function public.mutual_partner() returns uuid language sql stable security definer set search_path = '' as $$
  select them.user_id from public.household_members mine
  join public.household_members them on them.user_id = mine.partner and them.partner = mine.user_id and them.household_id = mine.household_id
  where mine.user_id = public.me()
$$;
create function public.partner_choose(member uuid) returns void language plpgsql security definer set search_path = '' as $$
declare home uuid := public.my_household();
begin
  if member is not null and (member = public.me() or not exists (select 1 from public.household_members m where m.user_id = member and m.household_id = home)) then raise exception 'That person is not in your household.'; end if;
  update public.household_members m set partner = member where m.user_id = public.me();
end $$;
-- Notes are shown only while both people are connected.
create function public.partner_get() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'chosen', (select m.partner from public.household_members m where m.user_id = public.me()),
    'connected', public.mutual_partner(),
    'askedBy', (select coalesce(jsonb_agg(m.user_id), '[]'::jsonb) from public.household_members m join public.household_members mine on mine.user_id = public.me() and mine.household_id = m.household_id where m.partner = public.me()),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'mine', n.sender = public.me(), 'kind', n.kind, 'body', n.body, 'at', n.created_at, 'seen', n.seen_at is not null) order by n.created_at desc), '[]'::jsonb)
      from (select * from public.notes x where (x.sender = public.me() and x.receiver = public.mutual_partner()) or (x.receiver = public.me() and x.sender = public.mutual_partner()) order by x.created_at desc limit 50) n))
$$;
create function public.note_send(note uuid, note_kind text, note_body text) returns void language plpgsql security definer set search_path = '' as $$
declare them uuid := public.mutual_partner();
begin
  if them is null then raise exception 'You are not connected to a partner right now, so this was not sent.'; end if;
  insert into public.notes (id, sender, receiver, kind, body) values (note, public.me(), them, note_kind, trim(note_body)) on conflict (id) do nothing;
end $$;
create function public.notes_seen() returns void language sql security definer set search_path = '' as $$
  update public.notes n set seen_at = now() where n.receiver = public.me() and n.sender = public.mutual_partner() and n.seen_at is null
$$;

revoke execute on function public.chore_save(uuid, text, uuid, date, boolean), public.mutual_partner(), public.partner_choose(uuid), public.partner_get(), public.note_send(uuid, text, text), public.notes_seen() from public, anon, authenticated;
grant execute on function public.chore_save(uuid, text, uuid, date, boolean), public.partner_choose(uuid), public.partner_get(), public.note_send(uuid, text, text), public.notes_seen() to authenticated;
