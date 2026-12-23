import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ContactForm } from './ContactForm'

test('says what is wrong, then sends', async () => {
  const onSend = vi.fn()
  render(<ContactForm onSend={onSend} />)
  const email = screen.getByRole('textbox', { name: 'Email' })
  const send = screen.getByRole('button', { name: 'Send' })

  await userEvent.click(send)
  expect(email).toBeInvalid()
  expect(email).toHaveAccessibleDescription('Enter an email address.')
  expect(email).toHaveFocus()
  expect(onSend).not.toHaveBeenCalled()

  await userEvent.type(email, 'ada@example.com')
  await userEvent.click(send)
  expect(onSend).toHaveBeenCalledWith('ada@example.com')
})
