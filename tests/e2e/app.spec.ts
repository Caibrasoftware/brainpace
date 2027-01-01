import { devices, expect, test, type Browser, type Page } from '@playwright/test'

const phone = devices['Pixel 7']
const open = async (browser: Browser, options = {}) => {
  const page = await (await browser.newContext(options)).newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('./')
  return { page, errors }
}
const quickAdd = async (page: Page, title: string) => {
  await page.getByLabel('Add something for today').fill(title)
  await page.getByLabel('Add something for today').press('Enter')
}
const fillAccount = async (page: Page, mode: 'New account' | 'I have one', email: string, password = 'correct horse') => {
  await page.goto('./#my-account')
  await page.getByText(mode, { exact: true }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Password/).fill(password)
  if (mode === 'New account') await page.getByLabel('I’m 13 or older').check()
  await page.getByRole('button', { name: mode === 'New account' ? 'Create account' : 'Sign in' }).click()
}
const emailLink = async (page: Page) => (await page.request.get('http://localhost:4198/last-link')).json() as Promise<string>
const saved = (page: Page) => expect(page.getByText('Everything is saved to your account.')).toBeVisible()
/** Signs up, then opens the link from the confirmation email. */
const join = async (page: Page, email: string) => {
  await fillAccount(page, 'New account', email)
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  await page.goto('about:blank')
  await page.goto(await emailLink(page))
  await saved(page)
}

test('a day on one device, kept after a reload', async ({ browser }) => {
  const { page, errors } = await open(browser)
  await page.goto('./#today')
  for (const t of ['Clean the kitchen', 'Email the landlord', 'c', 'd', 'e', 'f', 'g']) await quickAdd(page, t)
  await expect(page.getByText('Show 2 more kept out of the way')).toBeVisible()

  await page.locator('.row-main', { hasText: 'Clean the kitchen' }).click()
  await page.getByRole('button', { name: 'Suggest steps' }).click()
  await page.getByLabel('Keep showing this on low days').check()
  await page.keyboard.press('Escape')
  await page.getByText('Not much', { exact: true }).click()
  await expect(page.getByText('Show 6 more kept out of the way')).toBeVisible()
  await expect(page.getByText('Next step: Put on something to listen to')).toBeVisible()

  await page.reload()
  await expect(page.getByText('Show 6 more kept out of the way')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Clean the kitchen: mark done' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('checkbox', { name: 'Clean the kitchen: mark done' })).toBeVisible()

  await page.getByRole('button', { name: 'Focus on Clean the kitchen' }).click()
  await page.getByRole('button', { name: 'Step done' }).click()
  await expect(page.getByRole('heading', { name: 'Clear one patch of counter' })).toBeVisible()
  await page.getByRole('button', { name: 'Stop for now' }).click()
  expect(errors).toEqual([])
})

test('brain dump becomes tasks', async ({ browser }) => {
  const { page } = await open(browser, phone)
  await page.goto('./#dump')
  await page.getByLabel('Everything on your mind').fill('call mum\n- dish soap\n\nthat song')
  await page.getByRole('button', { name: 'Put it down' }).click()
  await page.getByRole('listitem').filter({ hasText: 'call mum' }).getByRole('button', { name: 'To do' }).click()
  await page.getByLabel('Put “dish soap” somewhere else').selectOption('grocery')
  await expect(page.getByRole('button', { name: 'Toss it' })).toHaveCount(1)
  await page.goto('./#tasks')
  await expect(page.getByRole('button', { name: /^Call mum/ })).toBeVisible()
  await page.goto('./#groceries')
  await expect(page.getByRole('checkbox', { name: 'Dish soap' })).toBeVisible()
})

test('a flexible routine, with a short version', async ({ browser }) => {
  const { page } = await open(browser)
  await page.goto('./#routines')
  await page.getByRole('button', { name: 'Gentle morning' }).click()
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(6)
  await page.goto('./#today')
  await page.getByText('Not much', { exact: true }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(3)
  for (const box of await page.getByRole('checkbox').all()) { await box.click(); await expect(box).toBeChecked() }
  await page.goto('./#rewind')
  await expect(page.getByText('1 routine started or finished')).toBeVisible()
})

test('coming back after a break is a choice, not a backlog', async ({ browser }) => {
  const { page } = await open(browser)
  await page.goto('./#today')
  await quickAdd(page, 'Old thing one')
  await quickAdd(page, 'Old thing two')
  await expect(page.locator('.row-main', { hasText: 'Old thing' })).toHaveCount(2)
  await page.clock.setSystemTime(Date.now() + 9 * 86_400_000)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await expect(page.getByText('Old thing one')).toHaveCount(0)
  await page.getByRole('button', { name: 'Save them all for later' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toHaveCount(0)
  await page.goto('./#tasks')
  await expect(page.getByText('Old thing one')).toBeVisible()
})

test('a computer and a phone stay in step', async ({ browser }) => {
  const pc = await open(browser), mobile = await open(browser, phone)
  await pc.page.goto('./#today')
  await quickAdd(pc.page, 'Started on the computer')
  await join(pc.page, 'caitt@example.com')
  await mobile.page.locator('.themes').getByText('Night Sky').click()
  await fillAccount(mobile.page, 'I have one', 'caitt@example.com')
  await saved(mobile.page)
  await mobile.page.goto('./#today')
  await expect(mobile.page.locator('.row-main', { hasText: 'Started on the computer' })).toBeVisible()

  // Edits made with no connection are kept, then sent.
  await mobile.page.context().setOffline(true)
  await mobile.page.getByRole('checkbox', { name: 'Started on the computer: mark done' }).click()
  await quickAdd(mobile.page, 'Added on the bus')
  await mobile.page.waitForTimeout(1600)
  await mobile.page.context().setOffline(false)
  await mobile.page.waitForTimeout(1500)
  await pc.page.goto('./#my-account')
  await pc.page.getByRole('button', { name: 'Sync now' }).click()
  await pc.page.goto('./#today')
  await expect(pc.page.locator('.row-main', { hasText: 'Added on the bus' })).toBeVisible()
  await expect(pc.page.getByRole('checkbox', { name: 'Started on the computer: mark not done' })).toBeVisible()

  // Signing out clears the device; another person then starts empty.
  await mobile.page.goto('./#my-account')
  await mobile.page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await mobile.page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click()
  await expect(mobile.page.getByText('Use it on your phone and computer')).toBeVisible()
  await join(mobile.page, 'brandon@example.com')
  await mobile.page.goto('./#today')
  await expect(mobile.page.getByText('Added on the bus')).toHaveCount(0)
  expect(pc.errors).toEqual([])
})

test('nothing overflows a small phone, in any theme, at the largest text', async ({ browser }) => {
  const { page } = await open(browser, { ...phone, viewport: { width: 360, height: 740 } })
  await page.goto('./#today')
  await quickAdd(page, 'Put together the paperwork for the insurance reimbursement')
  await page.goto('./#my-settings')
  await page.getByText('Largest').click()
  for (const theme of ['Lavender', 'Botanical', 'Retro Computer']) {
    await page.goto('./#my-settings')
    await page.locator('.themes').getByText(theme).click()
    for (const p of ['home', 'today', 'dump', 'tasks', 'routines', 'rewind', 'reset', 'calendar', 'family', 'together', 'kitchen', 'recipes', 'groceries', 'money', 'kids', 'bestie-lab', 'my-account', 'my-settings']) {
      await page.goto('./#' + p)
      await page.waitForTimeout(80)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${theme} ${p}`).toBeLessThanOrEqual(360)
    }
  }
})

test('RPG mode turns the day into a map, and back again', async ({ browser }) => {
  for (const options of [{}, { ...phone, viewport: { width: 360, height: 740 } }]) {
    const { page, errors } = await open(browser, options)
    await page.goto('./#today')
    for (const t of ['Email the landlord', 'Dentist', 'Order printer ink']) await quickAdd(page, t)
    await page.goto('./#my-settings')
    await page.getByText('RPG', { exact: true }).click()
    await page.getByText('Mage', { exact: true }).click()
    await page.reload()
    for (const p of ['home', 'today', 'dump', 'tasks', 'routines', 'rewind', 'reset', 'calendar', 'family', 'together', 'kitchen', 'recipes', 'groceries', 'money', 'kids', 'bestie-lab', 'my-account', 'my-settings']) {
      await page.goto('./#' + p)
      await page.waitForTimeout(80)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0)
    }
    await page.goto('./#home')
    const map = page.getByRole('list', { name: 'Today’s quests, in order' })
    await expect(map.getByRole('button')).toHaveCount(3)
    await map.getByRole('button', { name: 'Email the landlord, next quest' }).click()
    await page.getByRole('button', { name: 'Complete quest' }).last().click()
    await expect(map.getByRole('button', { name: 'Email the landlord, complete' })).toBeVisible()
    await expect(map.getByRole('button', { name: 'Dentist, next quest' })).toBeVisible()
    await page.goto('./#my-settings')
    await page.getByText('Regular', { exact: true }).first().click()
    await page.goto('./#today')
    await expect(page.getByRole('list', { name: 'Today, in order' }).getByRole('button')).toHaveCount(3)
    expect(errors).toEqual([])
  }
})

test('a forgotten password can be replaced', async ({ browser }) => {
  const { page } = await open(browser)
  await join(page, 'forgetful@example.com')
  const other = (await open(browser)).page
  await fillAccount(other, 'I have one', 'forgetful@example.com', 'not the password')
  await expect(other.getByText('That email and password don’t match an account.')).toBeVisible()
  await other.getByRole('button', { name: 'Forgot your password?' }).click()
  await other.getByLabel('Email').fill('forgetful@example.com')
  await other.getByRole('button', { name: 'Email me a link' }).click()
  await expect(other.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  await other.goto('about:blank')
  await other.goto(await emailLink(other))
  await other.getByLabel(/^New password/).fill('a brand new one')
  await other.getByRole('button', { name: 'Save new password' }).click()
  await saved(other)
  await other.getByRole('button', { name: 'Delete account' }).click()
  await other.getByRole('dialog').getByLabel('Password').fill('a brand new one')
  await other.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click()
  await expect(other.getByText('Use it on your phone and computer')).toBeVisible()
})

test('a household shares the chore, and partners share only what they send', async ({ browser }) => {
  const ann = await open(browser), ben = await open(browser, phone)
  await join(ann.page, 'ann@example.com')
  await join(ben.page, 'ben@example.com')
  await ben.page.goto('./#family')
  await ben.page.getByLabel('What needs doing?').fill('Water the plants')
  await ben.page.getByRole('button', { name: 'Add chore' }).click()
  await ann.page.goto('./#family')
  await ann.page.getByLabel('What’s it called?').fill('Maple Street')
  await ann.page.getByLabel('What should they call you?').fill('Ann')
  await ann.page.getByRole('button', { name: 'Start household' }).click()
  await ann.page.getByRole('button', { name: 'Invite someone' }).click()
  const code = (await ann.page.locator('.code').textContent())!
  await ben.page.getByText('Join with a code').click()
  await ben.page.getByLabel('Invite code').fill(code)
  await ben.page.getByLabel('What should they call you?').fill('Ben')
  await ben.page.getByRole('button', { name: 'Join household' }).click()
  // What Ben listed on his own moves over only when he says so.
  await ben.page.getByRole('button', { name: 'Share it' }).click()
  await ben.page.getByLabel('What needs doing?').fill('Clean the kitchen')
  await ben.page.getByRole('button', { name: 'Add chore' }).click()
  await ben.page.getByRole('listitem').filter({ hasText: 'Clean the kitchen' }).getByRole('button', { name: 'Add to my day' }).click()
  await ben.page.goto('./#today')
  await ben.page.locator('.row-main', { hasText: 'Clean the kitchen' }).click()
  await ben.page.getByLabel('Notes').fill('I really cannot face this')
  await ben.page.keyboard.press('Escape')
  await ben.page.getByRole('checkbox', { name: 'Clean the kitchen: mark done' }).click()
  await ben.page.waitForTimeout(1500)
  await ann.page.reload()
  await expect(ann.page.getByRole('checkbox', { name: 'Clean the kitchen: mark not done' })).toBeVisible()
  await expect(ann.page.getByText('Water the plants')).toBeVisible()
  expect(await ann.page.locator('body').innerText()).not.toContain('cannot face')

  await ann.page.goto('./#together')
  await ann.page.getByRole('button', { name: 'Choose' }).click()
  await expect(ann.page.getByText('Waiting for them to choose you')).toBeVisible()
  await ben.page.goto('./#together')
  await ben.page.reload()
  await ben.page.getByRole('button', { name: 'Choose' }).click()
  await ben.page.getByRole('button', { name: 'Check in' }).click()
  await ben.page.getByText('Tired', { exact: true }).click()
  await ben.page.getByText('Some quiet', { exact: true }).click()
  await ben.page.getByRole('button', { name: 'Send to Ann' }).click()
  await ann.page.goto('./#home')
  await ann.page.reload()
  await expect(ann.page.getByText('Ben sent you something.')).toBeVisible()
  await ann.page.goto('./#together')
  await expect(ann.page.getByText('I’m feeling tired. What would help: some quiet.')).toBeVisible()
  await ann.page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(ann.page.getByText('I’m feeling tired.')).toHaveCount(0)
  expect([...ann.errors, ...ben.errors]).toEqual([])
})

test('one line typed in reaches everything it touches', async ({ browser }) => {
  const { page, errors } = await open(browser)
  await page.clock.setFixedTime(new Date('2027-03-10T10:00:00'))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Today’s priorities' })).toBeVisible()
  const capture = async (text: string, reads: string) => {
    await page.keyboard.press('n')
    await page.getByLabel('What is it?').fill(text)
    await expect(page.locator('.reads')).toHaveText(reads)
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  }
  await capture('Jo’s birthday saturday', 'Jo’s birthday, Saturday')
  await capture('hydro bill $84.50 due the 12th', 'Hydro bill, due on day 12 of the month, $84.50')
  await capture('orzo, garlic and spinach', 'Orzo, Garlic, Spinach')

  // Groceries put away become what's at home, and dinner ideas follow.
  await page.goto('./#groceries')
  for (const g of ['Orzo', 'Garlic', 'Spinach']) await page.getByRole('checkbox', { name: g }).click()
  await page.getByRole('button', { name: 'Put away', exact: true }).click()
  await page.goto('./#home')
  const dinner = page.getByRole('region', { name: 'Dinner ideas' })
  await expect(dinner.getByText('Lemon orzo bowl')).toBeVisible()
  await expect(dinner.getByText('You already have 3 of 7 ingredients.')).toBeVisible()
  await dinner.getByRole('button', { name: 'Yes, please' }).click()
  await expect(dinner.getByText('4 things to buy first.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Calendar overview' }).getByText('Lemon orzo bowl')).toBeVisible()
  await dinner.getByRole('button', { name: 'Add to groceries' }).click()
  await page.goto('./#groceries')
  await expect(page.getByText('80 g for Lemon orzo bowl')).toBeVisible()
  await page.getByLabel('Add groceries').fill('feta')
  await page.getByLabel('Add groceries').press('Enter')
  await page.goto('./#home')
  await dinner.getByRole('button', { name: 'Change it' }).click()
  await page.goto('./#groceries')
  // Taking the meal off keeps only what was typed in by hand.
  await expect(page.getByRole('checkbox')).toHaveCount(1)
  await expect(page.getByRole('checkbox', { name: 'Feta' })).toBeVisible()

  // The bell knows about the birthday and the bill, and acts only when pressed.
  await page.getByRole('button', { name: /^Suggestions/ }).click()
  await page.getByRole('listitem').filter({ hasText: 'Get ready for Jo’s birthday?' }).getByRole('button', { name: 'Add to my tasks' }).click()
  await page.getByRole('listitem').filter({ hasText: 'Hydro bill is due' }).getByRole('button', { name: 'Mark paid' }).click()
  await page.keyboard.press('Escape')
  await page.goto('./#tasks')
  await expect(page.getByText('Get or wrap a gift')).toBeVisible()
  await page.goto('./#money')
  await expect(page.getByText('Paid this month')).toBeVisible()
  expect(errors).toEqual([])
})

test('food to avoid stays out of every suggestion', async ({ browser }) => {
  const { page } = await open(browser)
  await page.goto('./#kitchen')
  await page.getByText('Dairy', { exact: true }).click()
  await page.getByText('Vegetarian', { exact: true }).click()
  await page.getByRole('button', { name: 'Suggest a week' }).click()
  await expect(page.getByRole('button', { name: 'Yes, please' })).toHaveCount(7)
  const titles = await page.locator('.meal-main .lead').allTextContents()
  for (const t of titles) {
    await page.getByRole('button', { name: t, exact: true }).click()
    await expect(page.getByRole('dialog').getByText(/which you’ve said you avoid/)).toHaveCount(0)
    await expect(page.getByRole('dialog').getByText(/dairy/)).toHaveCount(0)
    await page.keyboard.press('Escape')
  }
})

test('widgets can be hidden, reordered and restored', async ({ browser }) => {
  const { page } = await open(browser)
  const names = () => page.locator('.widgets h2').allTextContents()
  await expect.poll(names).toEqual(['Today’s priorities', 'Calendar overview', 'Brain dump', 'At home', 'Together', 'Dinner ideas', 'On repeat', 'Little wins', 'A note from Bestie'])
  await page.getByRole('button', { name: 'Customize widgets' }).click()
  await page.getByRole('button', { name: 'Just the essentials' }).click()
  await expect.poll(names).toHaveLength(3)
  await page.getByRole('button', { name: 'Move Calendar overview up' }).click()
  await expect.poll(async () => (await names())[0]).toBe('Calendar overview')
  await page.reload()
  await expect.poll(async () => (await names())[0]).toBe('Calendar overview')
  await page.getByRole('button', { name: 'Customize widgets' }).click()
  await page.getByRole('button', { name: 'Restore defaults' }).click()
  await expect.poll(names).toHaveLength(9)
})

test('the page answers scrolling, unless motion is off', async ({ browser }) => {
  for (const reduced of [false, true]) {
    const { page } = await open(browser, reduced ? { reducedMotion: 'reduce' } : {})
    await expect(page.getByText('(C) Caibrasoft 2027')).toHaveCount(1)
    const hill = () => page.locator('.hill-2').evaluate((e) => getComputedStyle(e).transform)
    const before = await hill()
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(200)
    expect((await hill()) === before).toBe(reduced)
  }
})
