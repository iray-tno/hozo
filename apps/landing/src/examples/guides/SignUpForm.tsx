import { Paragraph, View } from '@hozo/core'
import { Alert, Button, Checkbox, Field, Form, Input, Select, Stack, useFormSubmit } from '@hozo/ui'
import { useState } from 'react'

const PLANS = [
  { value: 'free', label: 'Free' },
  { value: 'team', label: 'Team' },
]

// Stands in for your server. It knows one address already.
async function createAccount(email: string) {
  await new Promise((done) => setTimeout(done, 600))
  if (email === 'taken@example.com')
    throw new Error('There is already an account for this address.')
}

function SubmitButton({ busy }: { busy: boolean }) {
  const submit = useFormSubmit()
  return (
    <Button tone="accent" onPress={submit} disabled={busy}>
      {busy ? 'Creating…' : 'Create account'}
    </Button>
  )
}

export function SignUpForm() {
  const [email, setEmail] = useState('')
  const [plan, setPlan] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [tried, setTried] = useState(false)
  const [status, setStatus] = useState<'idle' | 'busy' | 'done'>('idle')
  const [failure, setFailure] = useState<string>()

  // What is wrong, worked out from the values. Nothing to keep in step.
  const errors = {
    email: email.includes('@') ? undefined : 'Enter an email address, such as ada@example.com.',
    plan: plan ? undefined : 'Choose a plan.',
    agreed: agreed ? undefined : 'Agree to the terms to continue.',
  }
  const valid = !errors.email && !errors.plan && !errors.agreed

  async function submit() {
    setTried(true)
    if (!valid || status === 'busy') return
    setStatus('busy')
    setFailure(undefined)
    try {
      await createAccount(email)
      setStatus('done')
    } catch (error) {
      setStatus('idle')
      setFailure(error instanceof Error ? error.message : 'Something went wrong. Try again.')
    }
  }

  if (status === 'done') {
    return (
      <Alert tone="accent" live="polite">
        Account created. Check {email} for a link.
      </Alert>
    )
  }

  return (
    <View className="w-full max-w-md">
      <Form accessibilityLabel="Create an account" onSubmit={submit}>
        <Stack gap="normal">
          {failure ? (
            <Alert tone="danger" live="assertive">
              {failure}
            </Alert>
          ) : null}
          <Field label="Email" error={tried ? errors.email : undefined} required>
            {(control) => (
              <Input
                {...control}
                inputMode="email"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
              />
            )}
          </Field>
          <Field label="Plan" error={tried ? errors.plan : undefined} required>
            {(control) => (
              <Select
                {...control}
                options={PLANS}
                placeholder="Choose one"
                value={plan}
                onValueChange={setPlan}
              />
            )}
          </Field>
          <Checkbox
            checked={agreed}
            onCheckedChange={setAgreed}
            invalid={tried && !agreed}
            accessibilityHint={tried ? errors.agreed : undefined}
          >
            I agree to the terms
          </Checkbox>
          {tried && errors.agreed ? (
            <Paragraph className="text-sm font-medium text-hozo-danger-text">
              {errors.agreed}
            </Paragraph>
          ) : null}
          <Stack direction="row">
            <SubmitButton busy={status === 'busy'} />
          </Stack>
        </Stack>
      </Form>
    </View>
  )
}
