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

  await page.getByRole('button', { name: /^Clean the kitchen/ }).click()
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
  await expect(page.getByRole('button', { name: 'Do today' })).toHaveCount(3)
  await page.getByRole('listitem').filter({ hasText: 'dish soap' }).getByRole('button', { name: 'Do today' }).click()
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByText('dish soap', { exact: true })).toBeVisible()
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
  await page.goto('./#progress')
  await expect(page.getByText('1 routine started or finished')).toBeVisible()
})

test('coming back after a break is a choice, not a backlog', async ({ browser }) => {
  const { page } = await open(browser)
  await page.goto('./#today')
  await quickAdd(page, 'Old thing one')
  await quickAdd(page, 'Old thing two')
  await expect(page.getByRole('button', { name: /^Old thing/ })).toHaveCount(2)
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
  await mobile.page.getByText('Night Sky').click()
  await fillAccount(mobile.page, 'I have one', 'caitt@example.com')
  await saved(mobile.page)
  await mobile.page.goto('./#today')
  await expect(mobile.page.getByText('Started on the computer')).toBeVisible()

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
  await expect(pc.page.getByText('Added on the bus')).toBeVisible()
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
  for (const theme of ['Soft Lavender', 'Botanical', 'Retro Computer']) {
    await page.goto('./#my-settings')
    await page.getByText(theme).click()
    for (const p of ['home', 'today', 'dump', 'tasks', 'routines', 'progress', 'my-account', 'my-settings']) {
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
    for (const p of ['home', 'today', 'dump', 'tasks', 'routines', 'progress', 'my-account', 'my-settings']) {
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
    await page.goto('./#home')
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

test('a household shares the chore, not the struggle', async ({ browser }) => {
  const ann = await open(browser), ben = await open(browser, phone)
  await join(ann.page, 'ann@example.com')
  await join(ben.page, 'ben@example.com')
  await ann.page.goto('./#household')
  await ann.page.getByLabel('What’s it called?').fill('Maple Street')
  await ann.page.getByLabel('What should they call you?').fill('Ann')
  await ann.page.getByRole('button', { name: 'Start household' }).click()
  await ann.page.getByRole('button', { name: 'Invite someone' }).click()
  const code = (await ann.page.locator('.code').textContent())!
  await ben.page.goto('./#household')
  await ben.page.getByText('Join with a code').click()
  await ben.page.getByLabel('Invite code').fill(code)
  await ben.page.getByLabel('What should they call you?').fill('Ben')
  await ben.page.getByRole('button', { name: 'Join household' }).click()
  await ben.page.getByLabel('What needs doing?').fill('Clean the kitchen')
  await ben.page.getByRole('button', { name: 'Share chore' }).click()
  await ben.page.getByRole('button', { name: 'Add to my day' }).click()
  await ben.page.goto('./#today')
  await ben.page.getByRole('button', { name: /^Clean the kitchen/ }).click()
  await ben.page.getByRole('button', { name: 'Suggest steps' }).click()
  await ben.page.getByLabel('Notes').fill('I really cannot face this')
  await ben.page.keyboard.press('Escape')
  await ben.page.getByRole('checkbox', { name: 'Clean the kitchen: mark done' }).click()
  await ben.page.waitForTimeout(1500)
  await ann.page.reload()
  await expect(ann.page.getByRole('checkbox', { name: 'Clean the kitchen: mark not done' })).toBeVisible()
  expect(await ann.page.locator('body').innerText()).not.toContain('cannot face')
  expect([...ann.errors, ...ben.errors]).toEqual([])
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
