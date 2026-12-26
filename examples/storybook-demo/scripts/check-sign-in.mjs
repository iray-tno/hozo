import assert from 'node:assert/strict'

// Trusted keys exercise the browser's implicit submission of a multi-field form.
export async function checkSignIn(page, origin) {
  await page.goto(`${origin}/iframe.html?id=screens-sign-in--default&viewMode=story`)
  const email = page.getByRole('textbox', { name: 'Email' })
  const password = page.locator('input[type=password]')
  const submit = page.locator('button[type=submit]')
  const focused = async (locator) =>
    assert.ok(await locator.evaluate((node) => node === document.activeElement))
  const ring = (locator) =>
    locator.evaluate((node) => {
      const box = node.type === 'password' ? node.parentElement : node
      const style = getComputedStyle(box)
      return (
        style.outlineStyle !== 'none' &&
        parseFloat(style.outlineWidth) >= 2 &&
        style.outlineColor !== 'rgba(0, 0, 0, 0)'
      )
    })
  await email.focus()
  assert.ok(await ring(email), 'email focus outline')
  assert.equal(await ring(password), false)
  for (const next of [password, page.getByRole('button', { name: 'Show password' }), submit]) {
    await page.keyboard.press('Tab')
    await focused(next)
    if (next === password) assert.ok(await ring(password), 'password group focus outline')
  }
  await page.keyboard.press('Enter')
  await page.getByText('Enter a valid email address.').waitFor()
  await focused(email)
  assert.match(
    await email.evaluate(
      (node) =>
        document.getElementById(node.getAttribute('aria-describedby').split(' ')[0]).textContent,
    ),
    /valid email/,
  )
  await email.fill('test@example.com')
  await email.press('Enter')
  await focused(password)
  await password.fill('example')
  await password.press('Enter')
  await page.getByRole('button', { name: 'Signing in…' }).waitFor()
  assert.ok(await submit.isDisabled())
  await password.press('Enter')
  await page.getByRole('button', { name: 'Reject attempt 1' }).click()
  await page.getByText('Could not sign in. Try again.').waitFor()
  assert.ok(await submit.isEnabled())
  assert.equal(await page.getByText('Example rejection').count(), 0)
  await submit.click()
  await page.getByRole('button', { name: 'Reject attempt 2' }).waitFor()
  console.log('[sign-in] tab order, field errors, Enter, duplicate prevention and retry passed')
}
