import { render, screen, userEvent } from '@testing-library/react-native'
import { ContactForm } from './ContactForm'

test('says what is wrong, then sends', async () => {
  const onSend = jest.fn()
  await render(<ContactForm onSend={onSend} />)

  await userEvent.press(screen.getByRole('button', { name: 'Send' }))
  expect(screen.getByText('Enter an email address.')).toBeOnTheScreen()
  expect(onSend).not.toHaveBeenCalled()

  await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
  await userEvent.press(screen.getByRole('button', { name: 'Send' }))
  expect(onSend).toHaveBeenCalledWith('ada@example.com')
})
