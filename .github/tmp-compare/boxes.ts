import { test } from 'e2e'

test('boxes', async ({ app, screen }) => {
  await app.open()
  await app.open('components')
  await screen.getByText('closes 0').first().waitFor()
  for (const name of ['Reverse', 'Move Alpha'])
    console.log('BOX', name, JSON.stringify(await screen.getByRole('button', name).boundingBox()))
})
