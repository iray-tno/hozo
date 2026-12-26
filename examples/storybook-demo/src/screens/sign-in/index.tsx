import { Heading, View } from '@hozo/core'
import { SubmitButton } from '@hozo/form'
import { Alert, Field, Form, Input, PasswordInput, Stack } from '@hozo/ui'
import { useRef, useState } from 'react'
import { Page } from './page'

export interface SignInScreenProps {
  onSignIn: (credentials: { email: string; password: string }) => Promise<void>
  /** Height of the navigation header above the Native screen. */
  top?: number
}

export function SignInScreen({ onSignIn, top }: SignInScreenProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [status, setStatus] = useState<'idle' | 'pending' | 'failed'>('idle')
  const pending = useRef(false)
  const emailError = /^[^\s@]+@[^\s@]+$/.test(email.trim())
    ? undefined
    : 'Enter a valid email address.'
  const passwordError = password ? undefined : 'Enter your password.'

  async function submit() {
    // Form checks the rendered errors. On the first attempt none are visible yet.
    if (pending.current) return
    setTried(true)
    if (emailError || passwordError) return
    pending.current = true
    setStatus('pending')
    try {
      await onSignIn({ email: email.trim(), password })
      setStatus('idle')
    } catch {
      // A server exception can contain credentials or reveal whether an account exists.
      setStatus('failed')
    } finally {
      pending.current = false
    }
  }

  return (
    <Page top={top}>
      <View className="flex-1 justify-center bg-hozo-surface p-6">
        <View className="w-full max-w-sm self-center gap-6">
          <Heading level={1} className="text-2xl font-bold text-hozo-text-body">
            Sign in
          </Heading>
          <Form onSubmit={submit}>
            <Stack gap="normal">
              <Field label="Email" required error={tried ? emailError : undefined}>
                {(control) => (
                  <Input
                    {...control}
                    inputMode="email"
                    autoCapitalize="none"
                    autoComplete="email"
                    value={email}
                    onChangeText={setEmail}
                  />
                )}
              </Field>
              <Field label="Password" required error={tried ? passwordError : undefined}>
                {(control) => (
                  <PasswordInput
                    {...control}
                    autoComplete="current-password"
                    value={password}
                    onChangeText={setPassword}
                  />
                )}
              </Field>
              {status === 'failed' ? (
                <Alert tone="danger" live="assertive">
                  Could not sign in. Try again.
                </Alert>
              ) : null}
              <SubmitButton
                disabled={status === 'pending'}
                className="items-center justify-center rounded-hozo-control bg-hozo-accent px-4 py-3 font-semibold text-hozo-on-accent hover:bg-hozo-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:bg-hozo-surface-raised disabled:text-hozo-text-subtle"
              >
                {status === 'pending' ? 'Signing in…' : 'Sign in'}
              </SubmitButton>
            </Stack>
          </Form>
        </View>
      </View>
    </Page>
  )
}
