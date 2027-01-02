import { expect, test } from 'e2e'

// What `scripts/check-web.mjs` drives in Chrome, on the Native half. Each test
// opens a screen, does one thing and reads what changed.

test('a link opens another screen', async ({ app, screen }) => {
  await app.open()
  await screen.getByRole('link', 'Open details').tap()

  await expect(screen.getByRole('link', 'Open details')).toHaveCount(0)
  await expect(screen.getByText('Expo Router accepted navigation from Hozo.')).toBeVisible()
})

test('a press updates the screen', async ({ app, screen }) => {
  await app.open('components')
  await screen.getByRole('button', 'Reverse').tap()

  await expect(screen.getByTestId('order')).toHaveText('order Delta Charlie Bravo Alpha')
})

test('a dialog opens and its button closes it', async ({ app, screen }) => {
  await app.open('components')
  await screen.getByRole('button', 'Open dialog').tap()
  await screen.getByText('Panel text').waitFor()
  await screen.getByRole('button', 'Done').tap()

  await expect(screen.getByText('Panel text')).toHaveCount(0)
})

// iPhones have no such button, and the edge swipe that stands in for it there
// does not close a modal.
test('the hardware back button closes a dialog', { platforms: ['android'] }, async ({
  app,
  screen,
}) => {
  await app.open('components')
  await screen.getByRole('button', 'Open dialog').tap()
  await screen.getByText('Panel text').waitFor()
  await app.back()

  await expect(screen.getByText('Panel text')).toHaveCount(0)
  await expect(screen.getByTestId('closes')).toHaveText('closes 1')
})

test('a windowed table mounts the rows in view and not the rest', async ({ app, screen }) => {
  await app.open('components')

  // By label: iOS offers a cell as one element, and not the text inside it. Android
  // leaves the column out of it from React Native 0.89, where TalkBack says it.
  await expect(screen.getByLabel(/^(Name, )?Row 0$/)).toBeVisible()
  await expect(screen.getByLabel(/^(Name, )?Row 900$/)).toHaveCount(0)
})
