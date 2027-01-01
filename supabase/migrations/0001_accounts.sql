-- BrainPace accounts: private sync and households.
-- Run once in the Supabase SQL editor (or with `supabase db push`). Never edit after it has run: add a new file.
--
-- Security model: nobody can read or write these tables directly. Row level security is on with no policies,
-- and table rights are revoked. The functions below are the only way in, and each one acts only for auth.uid().

create table public.records (
  user_id uuid not null references auth.users on delete cascade,
  id text not null check (length(id) between 1 and 200),
  kind text not null check (kind in ('task', 'thought', 'routine', 'routineLog', 'focus', 'settings')),
  data jsonb not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  seq bigint not null,
  primary key (user_id, id)
);
create unique index records_by_seq on public.records (user_id, seq);

create table public.sync_state (
  user_id uuid primary key references auth.users on delete cascade,
  seq bigint not null default 0
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60)
);
-- One household per person for now: the primary key says so.
create table public.household_members (
  user_id uuid primary key references auth.users on delete cascade,
  household_id uuid not null references public.households on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  role text not null check (role in ('owner', 'member')),
  joined_at timestamptz not null default clock_timestamp()
);
create index household_members_by_household on public.household_members (household_id);
create table public.household_invites (
  code text primary key,
  household_id uuid not null references public.households on delete cascade,
  expires_at timestamptz not null
);
-- Only what the household agreed to share: no steps, notes, times or reasons.
create table public.chores (
  id uuid primary key,
  household_id uuid not null references public.households on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  assignee uuid references auth.users on delete set null,
  day date,
  done boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index chores_by_household on public.chores (household_id);

alter table public.records enable row level security;
alter table public.sync_state enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.chores enable row level security;
revoke all on public.records, public.sync_state, public.households, public.household_members, public.household_invites, public.chores from anon, authenticated;

create function public.me() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  return auth.uid();
end $$;

-- Sends changes up and brings changes down in one step. The newest edit of an item wins.
create function public.sync(since bigint, changes jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := public.me(); next_seq bigint; change jsonb; rows jsonb; n int;
begin
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 200 then raise exception 'Those changes could not be read.'; end if;
  insert into public.sync_state (user_id) values (me) on conflict do nothing;
  -- Locks this person's row, so two devices syncing at once take turns.
  select s.seq into next_seq from public.sync_state s where s.user_id = me for update;
  for change in select value from jsonb_array_elements(changes) loop
    next_seq := next_seq + 1;
    insert into public.records as r (user_id, id, kind, data, updated_at, deleted, seq)
    values (me, change->>'id', change->>'kind', case when (change->>'deleted')::boolean then '{}'::jsonb else change->'data' end,
            (change->>'updatedAt')::bigint, (change->>'deleted')::boolean, next_seq)
    on conflict (user_id, id) do update
      set kind = excluded.kind, data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, seq = excluded.seq
      where r.updated_at < excluded.updated_at;
  end loop;
  update public.sync_state s set seq = next_seq where s.user_id = me;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'data', p.data, 'updatedAt', p.updated_at, 'deleted', p.deleted) order by p.seq), '[]'::jsonb), count(*), coalesce(max(p.seq), since)
    into rows, n, next_seq
    from (select * from public.records r where r.user_id = me and r.seq > since order by r.seq limit 500) p;
  return jsonb_build_object('cursor', next_seq, 'more', n = 500, 'changes', rows);
end $$;

create function public.my_household() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare found_id uuid;
begin
  select m.household_id into found_id from public.household_members m where m.user_id = public.me();
  if found_id is null then raise exception 'You are not in a household.'; end if;
  return found_id;
end $$;

create function public.household_get() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', h.id, 'name', h.name, 'me', mine.user_id, 'role', mine.role,
    'members', (select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.name, 'role', m.role) order by m.joined_at) from public.household_members m where m.household_id = h.id),
    'chores', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'assignee', c.assignee, 'day', c.day, 'done', c.done) order by c.done, c.day nulls last, c.created_at), '[]'::jsonb) from public.chores c where c.household_id = h.id))
  from public.household_members mine join public.households h on h.id = mine.household_id
  where mine.user_id = public.me()
$$;

create function public.household_create(household_name text, my_name text) returns void language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if exists (select 1 from public.household_members m where m.user_id = public.me()) then raise exception 'You are already in a household. Leave it first.'; end if;
  insert into public.households (name) values (trim(household_name)) returning id into new_id;
  insert into public.household_members (user_id, household_id, name, role) values (public.me(), new_id, trim(my_name), 'owner');
end $$;

-- A code works once, for seven days.
create function public.household_invite() returns text language plpgsql security definer set search_path = '' as $$
declare new_code text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)); home uuid := public.my_household();
begin
  if not exists (select 1 from public.household_members m where m.user_id = public.me() and m.role = 'owner') then raise exception 'Only the household owner can invite people.'; end if;
  delete from public.household_invites i where i.expires_at < now() or i.household_id = home;
  insert into public.household_invites values (new_code, home, now() + interval '7 days');
  return new_code;
end $$;

create function public.household_join(invite text, my_name text) returns void language plpgsql security definer set search_path = '' as $$
declare home uuid;
begin
  if exists (select 1 from public.household_members m where m.user_id = public.me()) then raise exception 'You are already in a household. Leave it first.'; end if;
  delete from public.household_invites i where i.code = upper(regexp_replace(invite, '[^0-9A-Za-z]', '', 'g')) and i.expires_at > now() returning i.household_id into home;
  if home is null then raise exception 'That code is wrong, used or expired. Ask for a new one.'; end if;
  insert into public.household_members (user_id, household_id, name, role) values (public.me(), home, trim(my_name), 'member');
end $$;

-- Not callable from the app. Keeps a household in order when someone goes.
create function public.household_drop_member(leaver uuid) returns void language plpgsql security definer set search_path = '' as $$
declare home uuid; was text;
begin
  delete from public.household_members m where m.user_id = leaver returning m.household_id, m.role into home, was;
  if home is null then return; end if;
  update public.chores c set assignee = null where c.household_id = home and c.assignee = leaver;
  if not exists (select 1 from public.household_members m where m.household_id = home) then
    delete from public.households h where h.id = home;
  elsif was = 'owner' then
    update public.household_members set role = 'owner' where user_id = (select m.user_id from public.household_members m where m.household_id = home order by m.joined_at limit 1);
  end if;
end $$;
create function public.household_leave() returns void language plpgsql security definer set search_path = '' as $$
begin perform public.household_drop_member(public.me()); end $$;
create function public.household_remove(member uuid) returns void language plpgsql security definer set search_path = '' as $$
declare home uuid := public.my_household();
begin
  if not exists (select 1 from public.household_members m where m.user_id = public.me() and m.role = 'owner') then raise exception 'Only the household owner can remove people.'; end if;
  if member = public.me() or not exists (select 1 from public.household_members m where m.user_id = member and m.household_id = home) then raise exception 'That person is not in your household.'; end if;
  perform public.household_drop_member(member);
end $$;

create function public.chore_save(chore uuid, chore_title text, chore_assignee uuid, chore_day date) returns void language plpgsql security definer set search_path = '' as $$
declare home uuid := public.my_household();
begin
  if chore_assignee is not null and not exists (select 1 from public.household_members m where m.user_id = chore_assignee and m.household_id = home) then raise exception 'That person is not in your household.'; end if;
  insert into public.chores as c (id, household_id, title, assignee, day) values (chore, home, trim(chore_title), chore_assignee, chore_day)
  on conflict (id) do update set title = excluded.title, assignee = excluded.assignee, day = excluded.day where c.household_id = home;
end $$;
create function public.chore_done(chore uuid, is_done boolean) returns void language sql security definer set search_path = '' as $$
  update public.chores c set done = is_done where c.id = chore and c.household_id = public.my_household()
$$;
create function public.chore_delete(chore uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.chores c where c.id = chore and c.household_id = public.my_household()
$$;

-- Erases the person and, through the references above, everything that is theirs.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.household_drop_member(public.me());
  delete from auth.users u where u.id = public.me();
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.me(), public.sync(bigint, jsonb), public.household_get(), public.household_create(text, text), public.household_invite(),
  public.household_join(text, text), public.household_leave(), public.household_remove(uuid), public.chore_save(uuid, text, uuid, date),
  public.chore_done(uuid, boolean), public.chore_delete(uuid), public.delete_my_account() to authenticated;
