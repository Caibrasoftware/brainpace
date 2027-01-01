/**
 * Starter steps from simple word matching. No AI and nothing leaves the device.
 * An AI service can replace this later behind the same function.
 */
const STARTERS: [RegExp, string[]][] = [
  [/\b(dish|dishes|kitchen)/i, ['Put on something to listen to', 'Clear one patch of counter', 'Rinse and stack the dishes', 'Wash or load them', 'Wipe the counter', 'Take out the garbage if it is full']],
  [/\blaundry|\bclothes/i, ['Gather clothes into one pile', 'Start one load', 'Set a timer for when it ends', 'Move it to the dryer or rack', 'Put away only what you will wear this week']],
  [/\b(e-?mail|reply|respond|message|text)\b/i, ['Open the message and read it once', 'Write one plain sentence that answers it', 'Add anything they asked for', 'Send it without a third re-read']],
  [/\b(call|phone|ring|appointment|book)\b/i, ['Find the number and the hours', 'Write down the one thing you need', 'Note two times that work for you', 'Call, or use online booking', 'Write down what they said']],
  [/\b(essay|paper|assignment|homework|study|report|write)\b/i, ['Open the instructions and the file', 'Write down what "finished" looks like', 'Do a rough, bad first bit for 10 minutes', 'Take a break', 'Pick the next small section']],
  [/\b(clean|tidy|declutter|bedroom|bathroom|living room|house)\b/i, ['Grab a garbage bag and bin anything that is garbage', 'Take cups and dishes to the kitchen', 'Put clothes in one pile', 'Clear one surface', 'Stop, or pick one more surface']],
  [/\b(grocer|shop|store|errand)/i, ['Check what is already in the fridge', 'List three easy meals', 'Write only the missing things', 'Get bags, keys and wallet by the door', 'Go, or place the order']],
  [/\b(bill|pay|tax|taxes|budget|bank|insurance|form|paperwork)\b/i, ['Gather the letter, login or account number', 'Find the amount and the date', 'Fill in or pay just this one', 'Save the confirmation somewhere obvious']],
  [/\b(shower|bath)\b/i, ['Put a towel and clean clothes in the bathroom', 'Turn the water on', 'Wash the parts that matter most', 'Dry off and get dressed']],
  [/\b(cook|dinner|lunch|breakfast|meal)\b/i, ['Pick the easiest option that counts as food', 'Get everything out on the counter', 'Start whatever takes longest', 'Do the rest while it cooks', 'Put the pan in to soak']],
  [/\b(pack|trip|travel|suitcase|move|moving)\b/i, ['Put the bag somewhere you will see it', 'Medication, chargers, ID and keys first', 'Clothes: one outfit per day, plus one', 'Toiletries', 'Check the door and the charger by the bed']],
]
const ANYTHING = ['Get what you need in front of you', 'Do the first two minutes, badly if needed', 'Do the next obvious bit', 'Decide if this is good enough to stop']

export const suggestSteps = (title: string) => STARTERS.find(([re]) => re.test(title))?.[1] ?? ANYTHING
