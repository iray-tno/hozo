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

test('the hardware back button closes a dialog', async ({ app, screen }) => {
  await app.open('components')
  await screen.getByRole('button', 'Open dialog').tap()
  await screen.getByText('Panel text').waitFor()
  await app.back()

  await expect(screen.getByText('Panel text')).toHaveCount(0)
  await expect(screen.getByTestId('closes')).toHaveText('closes 1')
})

test('a windowed table mounts the rows in view and not the rest', async ({ app, screen }) => {
  await app.open('components')

  await expect(screen.getByText('Row 0')).toBeVisible()
  await expect(screen.getByText('Row 900')).toHaveCount(0)
})
