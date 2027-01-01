/** What people usually need before something on the calendar. Offered, never added on its own. */
const PREP: [RegExp, string[]][] = [
  [/birthday|shower|wedding|anniversary/i, ['Get a card', 'Get or wrap a gift']],
  [/party/i, ['Sort out a gift or something to bring', 'Check the time and address']],
  [/trip|flight|travel|vacation|camping/i, ['Pack a bag', 'Charge devices and pack chargers', 'Find ID and tickets']],
  [/dentist|doctor|appointment|appt|check-?up|therapy|specialist|clinic/i, ['Find your health card and any forms', 'Write down what you want to ask']],
  [/interview/i, ['Pick what to wear', 'Write down three things you want to say']],
  [/field trip|school trip/i, ['Sign the form', 'Pack a lunch']],
  [/recital|concert|game|practice|lesson/i, ['Pack the gear']],
  [/exam|test|presentation/i, ['Do one short review', 'Pack what you need']],
]
export const prepFor = (title: string) => PREP.find(([re]) => re.test(title))?.[1] ?? null
