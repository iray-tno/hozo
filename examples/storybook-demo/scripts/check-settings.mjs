import assert from 'node:assert/strict'

export async function checkSettings(page, origin) {
  await page.goto(`${origin}/iframe.html?id=screens-settings--default&viewMode=story`)
  const email = page.getByRole('switch', { name: 'Email notifications' })
  const weekly = page.getByRole('switch', { name: 'Weekly summary' })
  const save = page.getByRole('button', { name: 'Save changes' })
  const focused = (element) => element.evaluate((node) => node === document.activeElement)
  const checkDraft = async () => {
    assert.equal(await email.isChecked(), false)
    assert.equal(await weekly.isChecked(), true)
  }
  assert.ok(await email.isChecked())
  assert.equal(await weekly.isChecked(), false)
  await email.press('Space')
  await page.keyboard.press('Tab')
  assert.ok(await focused(weekly))
  await page.keyboard.press('Space')
  await checkDraft()
  await page.keyboard.press('Tab')
  assert.ok(await focused(save))
  await page.keyboard.press('Enter')
  const pending = page.getByRole('button', { name: 'Saving…' })
  assert.equal(await pending.getAttribute('aria-busy'), 'true')
  assert.ok(await email.isDisabled())
  assert.ok(await weekly.isDisabled())
  await page.keyboard.press('Enter')
  // Resolve the mock request without moving focus away from the real save button.
  const finish = async (name) => page.getByRole('button', { name }).evaluate((node) => node.click())
  const payload = 'Save email off, summary on'
  await page.getByRole('button', { name: payload }).waitFor()
  await finish('Reject save 1')
  await page.getByText('Could not save changes. Try again.').waitFor()
  assert.ok(await focused(save))
  await checkDraft()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Reject save 2' }).waitFor()
  await finish(payload)
  await page.getByText('Changes saved.').waitFor()
  await checkDraft()
  await weekly.press('Space')
  assert.equal(await page.getByText('Changes saved.').count(), 0)
  console.log(
    '[settings] switch names, Space, busy, single save, focus, retained draft and retry passed',
  )
}
