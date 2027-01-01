/**
 * RPG mode's wording. Keys are the regular text, so anything missing here simply stays as it is.
 * Rule: a quest name may be playful, but a button must still say what it does.
 */
const QUEST: Record<string, string> = {
  // Navigation and page names
  Me: 'Hero', Family: 'Party', Kitchen: 'Tavern', Money: 'Treasury', Kids: 'Young heroes', Rewind: 'Chronicle', 'Bestie Lab': 'Bard’s corner', Calendar: 'Road ahead', Groceries: 'Provisions',
  'Today’s priorities': 'Today’s quests', 'Calendar overview': 'The road ahead', 'At home': 'The homestead', 'Dinner ideas': 'Tavern specials', 'On repeat': 'The bard’s playlist', 'Little wins': 'Small victories', 'A note from Bestie': 'A verse from Bestie', 'What would make today feel good?': 'Which quest would make today feel good?', 'Add a priority': 'Add a quest', 'Save thought': 'Stash it', 'Shared responsibilities': 'Party quests', 'Add a chore': 'Add a party quest', 'Add chore': 'Add quest',
  Home: 'Map', Today: 'Quests', 'Brain dump': 'Satchel', Tasks: 'Quest log', Routines: 'Rituals', Progress: 'Chronicle', Household: 'Party',
  'Add something': 'New quest',
  // Capacity
  'How much have you got in you today?': 'How much stamina have you got today?',
  // Home
  'Next up': 'Your next quest', 'Or this one': 'Or take this road', 'Mark done': 'Complete quest', 'Something else': 'Another quest', Start: 'Set out',
  'That’s today done': 'Every quest is done', 'Nothing planned for today': 'No quests today', 'What’s one thing that would make today easier?': 'What’s one small quest that would make today easier?',
  'Add one thing': 'Take on a quest', 'Add something anyway': 'Take on another anyway', Bestie: 'Bestie the bard',
  'Routines done for today': 'Today’s rituals are done', 'No routine today': 'No ritual today', 'See routines': 'See rituals', 'Make a routine': 'Make a ritual',
  'A routine here is a flexible list. Miss a day and nothing breaks.': 'A ritual is a flexible list. Miss a day and no curse befalls you.',
  'Whatever’s taking up space': 'Stuff it in the bag', 'Put it down': 'Put it in the satchel',
  'The next seven days': 'The road ahead', 'What you’ve done lately': 'Recent deeds', Routine: 'Ritual', 'See everything': 'Read the chronicle',
  'Finished things collect here, so you can see them instead of forgetting them.': 'Finished quests are written here, so your deeds aren’t forgotten.',
  'Start with:': 'First stage:',
  // Today, tasks
  'To do': 'Open quests', Done: 'Completed', Open: 'Active', 'Let go': 'Released', 'From before': 'Old quests',
  'Add something for today': 'Name a quest for today', 'Add something for later': 'Name a quest for later', 'Find a task': 'Find a quest',
  'Nothing here yet. Add something above, or sort your Brain dump.': 'The log is empty. Name a quest above, or sort your satchel.',
  'Finished tasks will show up here.': 'Completed quests will be listed here.',
  'When something stops mattering, let it go and it rests here. You can bring it back.': 'When a quest stops mattering, release it and it rests here. You can take it up again.',
  'See all routines': 'See all rituals',
  // Task editor
  Task: 'Quest', 'What is it?': 'What’s the quest?', 'Keep showing this on low days': 'Main quest', 'For things that really do need to happen.': 'Main quests still show on low days. The rest are side quests.',
  'Big or blurry tasks are easier in pieces. Add your own, or start from a suggestion and change it.': 'Big or blurry quests are easier in stages. Add your own, or start from a suggestion and change it.',
  Steps: 'Stages', 'Add step': 'Add stage', 'Add a step': 'Add a stage', 'Suggest steps': 'Suggest stages', 'Let it go': 'Release it', 'Bring it back': 'Take it up again', Focus: 'Set out',
  // Capture
  'Get it out of your head': 'A new quest appears', 'Add to today': 'Accept for today', 'Save for later': 'Put in the quest log', 'Put in Brain dump': 'Toss in the satchel',
  // Brain dump
  'Type everything. One thought per line. Order, spelling and sense are optional.': 'Empty your head into the bag. One thought per line. Order, spelling and sense are optional.',
  'Sort when you feel like it': 'Sort the loot when you feel like it', 'Do today': 'Quest for today', 'Do later': 'Quest for later', 'Kept notes': 'Kept scrolls', 'Keep as a note': 'Keep as a scroll',
  // Routines
  'Flexible lists that come back on the days you choose. Missed days leave no mark.': 'Flexible lists that return on the days you choose. Missed days leave no mark.',
  'New routine': 'New ritual', 'Edit routine': 'Edit ritual', 'Save routine': 'Save ritual',
  // Progress
  'Look what you did': 'Your deeds so far',
  'Nothing recorded in this stretch. That says nothing about how hard it was. Whatever you finish next will show up here.': 'No deeds written in this stretch. That says nothing about how hard the road was. Whatever you finish next goes here.',
  // Focus
  'Nothing in focus': 'Not on a quest', 'Pick something from Today and press play.': 'Pick a quest and press play.', 'Go to Today': 'See today’s quests', 'Step done': 'Stage cleared', 'Stop for now': 'Make camp',
  Paused: 'Resting', Pause: 'Rest', 'Keep going': 'Carry on', 'That’s the time you planned. Stop here, or keep going.': 'That’s the time you planned. Make camp here, or carry on.',
  // Household
  'Shared chores, without sharing how they’re going.': 'Shared quests, without sharing how they’re going.', 'Shared chores': 'Party quests', 'Share chore': 'Share quest',
  'It’s in your own list now. Finishing it there finishes it here.': 'It’s in your own quests now. Finishing it there finishes it here.',
  // Messages
  'Added to today.': 'Quest accepted.', 'Saved for later.': 'In the quest log for later.', 'Saved in Brain dump.': 'Tucked in your satchel.', 'Moved to today.': 'Quest moved to today.', 'Moved to tomorrow.': 'Quest moved to tomorrow.',
  'Let go. It’s in Tasks if you ever want it back.': 'Released. It’s in the quest log if you ever want it back.', 'Routine saved.': 'Ritual saved.', 'Routine deleted.': 'Ritual deleted.',
  'Saved. You can stop holding it now.': 'In the bag. You can stop carrying it now.',
  // Settings
  'Tasks with a time': 'Quests with a time', 'Routines with a start time': 'Rituals with a start time',
}

let quest = false
/** Set by App before anything renders, and again whenever the setting changes. */
export const setQuestWords = (on: boolean) => { quest = on }
export const isQuest = () => quest
export const say = (text: string) => (quest ? (QUEST[text] ?? text) : text)
/** "3 tasks" or "3 quests". */
export const taskWord = (n: number) => `${n} ${quest ? 'quest' : 'task'}${n === 1 ? '' : 's'}`
export const thingWord = (n: number) => `${n} ${quest ? 'quest' : 'thing'}${n === 1 ? '' : 's'}`
export const QUEST_WORDS = QUEST
