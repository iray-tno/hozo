import { Button } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { SignInScreen } from './screens/sign-in'

// Let the reader hold a request open and choose exactly when it fails.
function SignInExample() {
  const [attempt, setAttempt] = useState(0)
  const [fail, setFail] = useState<() => void>()
  function signIn() {
    setAttempt((value) => value + 1)
    return new Promise<void>((_, reject) => {
      setFail(() => () => {
        setFail(undefined)
        reject(new Error('Example rejection'))
      })
    })
  }
  return (
    <>
      <SignInScreen onSignIn={signIn} />
      {fail ? <Button onPress={fail}>Reject attempt {attempt}</Button> : null}
    </>
  )
}

const meta = {
  title: 'Screens/Sign in',
  component: SignInExample,
} satisfies Meta<typeof SignInExample>

export default meta
export const Default: StoryObj<typeof meta> = {}
