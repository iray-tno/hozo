import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { ContactForm } from './ContactForm'

test('the field fills the form', async () => {
  const screen = await render(<ContactForm onSend={() => {}} />)
  const form = screen.getByRole('form', { name: 'Contact' })
  const email = screen.getByRole('textbox', { name: 'Email' })

  // `w-80` with `p-8` on both sides leaves 256 pixels.
  await expect.element(form).toHaveStyle({ width: '256px' })
  await expect.element(email).toHaveStyle({ width: '256px' })
})
