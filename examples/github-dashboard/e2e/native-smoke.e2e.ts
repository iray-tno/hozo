import { expect, test } from 'e2e'

// GitHub's answers are in `petasos/network.mts`.

test('the queue loads and says it is empty', async ({ app, screen }) => {
  await app.open()

  await expect(screen.getByText('No open pull requests.')).toBeVisible()
})

test('a tab shows its own list', async ({ app, screen }) => {
  await app.open()
  await screen.getByRole('tab', 'Issues').tap()

  await expect(screen.getByText('A claimed issue')).toBeVisible()
})

test('a field shows its error', async ({ app, screen }) => {
  await app.open()
  await screen.getByRole('textbox', 'Public repository').fill('nope')
  await screen.getByRole('button', 'Open repository').tap()

  await expect(screen.getByText('Enter owner/repository.')).toBeVisible()
})

test('typing a repository opens it', async ({ app, screen }) => {
  await app.open()
  await screen.getByRole('textbox', 'Public repository').fill('a/b')
  await screen.getByRole('button', 'Open repository').tap()

  await expect(screen.getByText('a/b')).toBeVisible()
})

test('a failed request says what went wrong', async ({ app, screen }) => {
  await app.open()
  await screen.getByRole('textbox', 'Public repository').fill('a/missing')
  await screen.getByRole('button', 'Open repository').tap()

  await expect(screen.getByText('Public repository not found.')).toBeVisible()
})
