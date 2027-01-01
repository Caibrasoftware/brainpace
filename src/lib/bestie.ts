import type { Tone } from '../data/types'
import { isQuest } from './words'

/**
 * Preset lines only. Rules for adding more: joke about the situation, never about the person's worth;
 * never guess how someone feels; never mention anything private in a notification.
 */
export type Moment = 'hello' | 'low' | 'empty' | 'allDone' | 'done' | 'back' | 'nudge' | 'routine' | 'focus'
type Voice = Exclude<Tone, 'off'> | 'unhingedSwearing'

const LINES: Record<Moment, Record<Voice, string[]>> = {
  hello: {
    gentle: ['One thing at a time is a perfectly good plan.', 'Start anywhere. The order matters less than it seems.', 'Small counts. It always has.'],
    direct: ['Pick one. Start it. Adjust later.', 'The first two minutes are the hard part. Get those done.', 'You don’t need to feel ready to begin.'],
    unhinged: ['The list is not the boss of you. I am. Kidding. Mostly. Pick one.', 'We are not reorganizing the spice drawer instead. I see that look. First thing first.', 'Main character energy, side quest budget. Choose wisely.'],
    unhingedSwearing: ['Hey, gorgeous. Let’s get one damn thing done and act insufferable about it.', 'We are not reorganizing the spice drawer to avoid this shit. First thing first.', 'The list is long and it can wait its damn turn. Pick one.'],
  },
  low: {
    gentle: ['Low days count too. The rest is safely out of the way.', 'Only what really needs you is showing. Nothing was lost.'],
    direct: ['Low day. Essentials only. That’s the whole plan.', 'Do what’s here, skip what isn’t. It will keep.'],
    unhinged: ['Battery at 4%. We’re in goblin mode. Essentials only.', 'Bare minimum Olympics, and you’ve already qualified.'],
    unhingedSwearing: ['Battery at 4%. Essentials only, and everything else can piss off until later.', 'Bare minimum day. Hell yes. I support this completely.'],
  },
  empty: {
    gentle: ['Nothing planned. You can leave it that way.'],
    direct: ['Nothing planned. Add one thing, or enjoy the space.'],
    unhinged: ['An empty list? Suspicious. Delicious. Your call.'],
    unhingedSwearing: ['Nothing on the list? Look at this fancy-ass freedom.'],
  },
  allDone: {
    gentle: ['That’s everything you planned. You can stop now.'],
    direct: ['Done. Don’t add more just because there’s room.'],
    unhinged: ['List: defeated. Please do not go looking for its cousins.'],
    unhingedSwearing: ['You finished the whole damn list. Go lie down dramatically.'],
  },
  done: {
    gentle: ['Done. That one’s off your mind.', 'Finished. Nicely done.', 'That’s one less thing to carry.'],
    direct: ['Done. Next, or break?', 'Finished. Good work.', 'That’s handled.'],
    unhinged: ['Done! Somebody alert the press.', 'Look at you, finishing things like it’s legal.', 'Crossed off. Chef’s kiss.'],
    unhingedSwearing: ['Done! Hell yes. Somebody alert the press.', 'You did the damn thing. Literally.', 'Crossed off. That task can kiss your ass.'],
  },
  back: {
    gentle: ['It’s good to see you. Nothing here expired while you were away.'],
    direct: ['Welcome back. Keep what still matters and drop the rest.'],
    unhinged: ['Look who wandered back in! The list aged like milk, so let’s only keep the good bits.'],
    unhingedSwearing: ['Well, hey, stranger. Half this shit probably doesn’t matter anymore. Let’s find out.'],
  },
  nudge: {
    gentle: ['Coming up. A soft start is fine.'],
    direct: ['Coming up. Start with the first step.'],
    unhinged: ['This one won’t do itself. I checked.'],
    unhingedSwearing: ['This one isn’t going to do its damn self. I checked.'],
  },
  routine: {
    gentle: ['Ready when you are. Any part of it counts.'],
    direct: ['Time for this one. Do the first item.'],
    unhinged: ['It’s routine o’clock. Any part of it counts, even the weird bit.'],
    unhingedSwearing: ['Routine o’clock. Half-assing it is allowed and encouraged.'],
  },
  focus: {
    gentle: ['Just this. Everything else can wait.'],
    direct: ['One thing. Nothing else exists.'],
    unhinged: ['Phone down. Snacks acquired. Locked in like a raccoon with a french fry.'],
    unhingedSwearing: ['Phone down. Everything else can wait its damn turn.'],
  },
}

/** The same friend, with a lute. Used in RPG mode. */
const BARD: Record<Moment, Record<Voice, string[]>> = {
  hello: {
    gentle: ['One quest at a time. That’s how every good tale goes.', 'Any road will do. They all lead somewhere.', 'Even the great ones began by finding their boots.'],
    direct: ['Pick a quest. Take one step. The road sorts itself out.', 'You don’t need to feel heroic to set out.', 'First stage first. The rest comes later.'],
    unhinged: ['I’ve already written the ballad, so please do literally one thing in it.', 'The dragon is a metaphor. The dishes, sadly, are not.', 'No, alphabetizing your potions is not the quest. Nice try.'],
    unhingedSwearing: ['I’ve already written the damn ballad, so please do one thing in it.', 'The dragon is a metaphor. The dishes are very real and kind of an asshole.', 'Alphabetizing your potions is not the quest. Get your ass on the road, hero.'],
  },
  low: {
    gentle: ['Low stamina, short road. The other quests are resting in the mist.', 'Heroes sleep too. Only the main quests are showing.'],
    direct: ['Low stamina. Main quests only.', 'Short road today. The rest will keep.'],
    unhinged: ['One hit point and a stale biscuit. Main quests only.', 'Today’s legend: “They rested, and it was iconic.”'],
    unhingedSwearing: ['One hit point and a stale biscuit. Side quests can piss off.', 'Today’s legend: “They rested, and it was iconic as hell.”'],
  },
  empty: {
    gentle: ['No quests today. The inn is warm.'],
    direct: ['No quests. Take one on, or enjoy the inn.'],
    unhinged: ['No quests? I suppose I’ll write a ballad about soup.'],
    unhingedSwearing: ['No quests? Hell yes. I’ll write a ballad about soup.'],
  },
  allDone: {
    gentle: ['You reached the inn. The road is done for today.'],
    direct: ['All quests done. Stay at the inn.'],
    unhinged: ['To the inn! Do not talk to anyone with a mark over their head.'],
    unhingedSwearing: ['To the damn inn! Do not talk to anyone with a mark over their head.'],
  },
  done: {
    gentle: ['Quest complete. Well travelled.', 'Done. That one goes in the chronicle.', 'Quest complete. Your pack is lighter.'],
    direct: ['Quest complete. Onward, or rest?', 'Done. Solid work, hero.', 'Quest complete.'],
    unhinged: ['Quest complete! The peasants are weeping. Good weeping.', 'Quest complete! I rhymed your name with something terrible.', 'Done! Somewhere a tiny trumpet plays.'],
    unhingedSwearing: ['Quest complete! Hell yes. Somewhere a tiny trumpet plays.', 'Quest complete, you absolute badass.', 'Done! That quest got its ass handed to it.'],
  },
  back: {
    gentle: ['The fire’s still lit. Nothing was lost while you were away.'],
    direct: ['Welcome back. Keep the quests that matter and release the rest.'],
    unhinged: ['The hero returns! I told everyone you were on a mysterious side quest.'],
    unhingedSwearing: ['The hero returns! Half these quests are bullshit by now. Let’s look.'],
  },
  nudge: {
    gentle: ['This quest is near. A soft start is fine.'],
    direct: ['This quest is near. Start with the first stage.'],
    unhinged: ['A quest approaches. It looks nervous. Good.'],
    unhingedSwearing: ['A quest approaches. Go scare the hell out of it.'],
  },
  routine: {
    gentle: ['Ready when you are. Any part of the ritual counts.'],
    direct: ['Time for the ritual. Do the first part.'],
    unhinged: ['The ritual begins. Robes optional. Any part counts.'],
    unhingedSwearing: ['The ritual begins. Half-assing it still pleases the gods.'],
  },
  focus: {
    gentle: ['Just this road. Everything else can wait.'],
    direct: ['One quest. Nothing else on the map.'],
    unhinged: ['Sword out, snacks packed, ignoring all suspicious old men at crossroads.'],
    unhingedSwearing: ['Sword out, snacks packed. Everyone else can wait their damn turn.'],
  },
}

const PLAIN: Partial<Record<Moment, string>> = {
  done: 'Done.', allDone: 'Everything planned for today is done.', empty: 'Nothing planned for today.',
  low: 'Showing essentials only.', back: 'Welcome back.', nudge: 'Coming up.', routine: 'Time to start.',
}

/** The same seed gives the same line, so a message doesn't change while someone is reading it. */
export function bestie(moment: Moment, tone: Tone, swearing: boolean, seed: number | string = Date.now(), quest = isQuest()) {
  if (tone === 'off') return PLAIN[moment] ?? ''
  const lines = (quest ? BARD : LINES)[moment][tone === 'unhinged' && swearing ? 'unhingedSwearing' : tone]
  let h = 0
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return lines[h % lines.length]
}
export const ALL_LINES = [LINES, BARD]
