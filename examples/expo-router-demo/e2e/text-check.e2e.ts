import { expect, type Screen, test } from 'e2e'

// The screen made for looking at on a phone, read here on every change. Its
// boxes are numbered; those that need a press or typing have a test of their own.

const AT_ONCE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 22, 23, 24]

// Inside a button with a name of its own, "Previous page". iOS offers that as
// one element with its name, and not the text inside it.
const NOT_ON_IOS = [23]

/**
 * Each box from the top down. What is off the screen is not in the tree, so
 * this drags half a screen at a time; a plain swipe goes to the end at once.
 * Slowly, because iOS glides on after a fast one, past a box it never showed.
 */
async function readDown(screen: Screen, platform: string, name: string) {
  for (const n of AT_ONCE) {
    if (platform === 'ios' && NOT_ON_IOS.includes(n)) continue
    const text = screen.getByText(`${n} ${name}`)
    for (let drags = 0; drags < 3 && (await text.count()) === 0; drags++)
      await screen.swipe({
        from: { x: '50%', y: '80%' },
        to: { x: '50%', y: '40%' },
        duration: 2000,
      })
    await expect(text).toBeVisible()
  }
}

test('every way of writing text is drawn, and drawn again when it changes', async ({
  app,
  screen,
  platform,
}) => {
  await app.open('text-check')
  await readDown(screen, platform, 'Ada')

  const change = screen.getByRole('button', 'Change the name')
  await screen.scrollUntilVisible(change, { direction: 'up' })
  await change.tap()
  await readDown(screen, platform, 'Grace')
})

test('text in a popover is drawn', async ({ app, screen }) => {
  await app.open('text-check')
  await screen.scrollUntilVisible(screen.getByText('17 Ada'))
  await screen.getByText('17 Ada').tap()

  await expect(screen.getByText('18 Ada')).toBeVisible()
})

test('an option of a combobox is drawn', async ({ app, screen }) => {
  await app.open('text-check')
  await screen.scrollUntilVisible(screen.getByLabel('Combobox'))
  await screen.getByLabel('Combobox').fill('a')
  // The list opens under the field, which on iOS can be behind the keyboard.
  await screen.scrollUntilVisible(screen.getByText('21 Ada'))

  await expect(screen.getByText('21 Ada')).toBeVisible()
})

test('text among the children of an alert dialog is drawn', async ({ app, screen }) => {
  await app.open('text-check')
  const open = screen.getByRole('button', 'Open the dialog')
  await screen.scrollUntilVisible(open)
  await open.tap()

  await expect(screen.getByText('25 Ada')).toBeVisible()
})
