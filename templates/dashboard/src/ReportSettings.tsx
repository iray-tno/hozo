import { Heading, Paragraph, Text, View } from '@hozo/core'
import { useFormSubmit } from '@hozo/form'
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Field,
  Form,
  Input,
  RadioGroup,
  Stack,
  Switch,
} from '@hozo/ui'
import { useState } from 'react'

const FREQUENCIES = [
  { value: 'daily', label: 'Every morning' },
  { value: 'weekly', label: 'Mondays' },
  { value: 'monthly', label: 'The first of the month' },
]

const groupLabel = 'text-sm font-medium text-hozo-text'

const SECTIONS = ['Revenue', 'Orders by channel', 'Units by category', 'Refunds'] as const

function SaveButton() {
  const submit = useFormSubmit()
  return (
    <Button tone="accent" onPress={submit}>
      Save
    </Button>
  )
}

/** A settings form: the other half of most dashboards. */
export function ReportSettings() {
  const [enabled, setEnabled] = useState(true)
  const [recipients, setRecipients] = useState('team@example.com')
  const [frequency, setFrequency] = useState('weekly')
  const [sections, setSections] = useState<readonly string[]>(['Revenue', 'Orders by channel'])
  const [saved, setSaved] = useState(false)

  const invalid = recipients
    .split(',')
    .map((address) => address.trim())
    .some((address) => !/^\S+@\S+\.\S+$/.test(address))
  const all = sections.length === SECTIONS.length

  return (
    <Card>
      <Form accessibilityLabel="Emailed report" onSubmit={() => setSaved(true)}>
        <Stack gap="normal">
          <Heading level={2} className="text-lg font-semibold text-hozo-text">
            Emailed report
          </Heading>
          <Paragraph className="text-sm text-hozo-text-muted">
            A summary of this page, sent to your team.
          </Paragraph>
          <View className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Stack gap="normal">
              <Switch
                checked={enabled}
                onCheckedChange={(next) => {
                  setEnabled(next)
                  setSaved(false)
                }}
              >
                Send the report
              </Switch>
              <Field
                label="Recipients"
                description="Separate addresses with commas."
                error={enabled && invalid ? 'One of these is not an email address.' : undefined}
                required={enabled}
              >
                {(control) => (
                  <Input
                    {...control}
                    value={recipients}
                    onChangeText={(next) => {
                      setRecipients(next)
                      setSaved(false)
                    }}
                    inputMode="email"
                  />
                )}
              </Field>
            </Stack>
            <Stack gap="tight">
              <Text className={groupLabel}>How often</Text>
              <RadioGroup
                options={FREQUENCIES}
                accessibilityLabel="How often"
                value={frequency}
                onValueChange={(next) => {
                  setFrequency(next)
                  setSaved(false)
                }}
              />
            </Stack>
            <Stack gap="tight">
              <Text className={groupLabel}>Sections</Text>
              <Checkbox
                checked={all ? true : sections.length === 0 ? false : 'mixed'}
                onCheckedChange={(next) => setSections(next === true ? SECTIONS : [])}
              >
                Every section
              </Checkbox>
              {SECTIONS.map((section) => (
                // `className` on a Checkbox styles its box, so the indent goes on
                // a wrapper.
                <View key={section} className="pl-6">
                  <Checkbox
                    checked={sections.includes(section)}
                    onCheckedChange={(next) =>
                      setSections((chosen) =>
                        next === true
                          ? [...chosen, section]
                          : chosen.filter((one) => one !== section),
                      )
                    }
                  >
                    {section}
                  </Checkbox>
                </View>
              ))}
            </Stack>
          </View>
          <Stack direction="row" gap="tight" align="center">
            <SaveButton />
          </Stack>
          {saved && (
            <Alert live="polite">
              Saved. The next report goes out{' '}
              {FREQUENCIES.find((f) => f.value === frequency)?.label.toLowerCase()}.
            </Alert>
          )}
        </Stack>
      </Form>
    </Card>
  )
}
