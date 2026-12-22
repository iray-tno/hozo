// `@hozo/ui`'s InputGroup (#2930): one border and one ring around a field and
// what is beside it. `RightToLeft` is the same markup with the ends swapped by
// the direction alone.

import { Text, View } from '@hozo/primitives'
import { Button, Field, Input, InputGroup, InputGroupEnd, InputGroupStart } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'UI/InputGroup',
} satisfies Meta

export default meta

function Fields() {
  return (
    <View className="w-full max-w-md gap-6 bg-hozo-surface p-6">
      <Field label="Site address" description="The part after https://">
        {(control) => (
          <InputGroup testID="site">
            <InputGroupStart>
              <Text className="text-sm text-hozo-text-muted">https://</Text>
            </InputGroupStart>
            <Input {...control} defaultValue="hozo.dev" />
            <InputGroupEnd>
              <Button size="sm" tone="neutral" onPress={() => {}}>
                Copy
              </Button>
            </InputGroupEnd>
          </InputGroup>
        )}
      </Field>
      <Field label="Weight" description="In kilograms" error="Enter a number.">
        {(control) => (
          <InputGroup testID="weight">
            <Input {...control} defaultValue="heavy" />
            <InputGroupEnd className="pe-3">
              <Text className="text-sm text-hozo-text-muted">kg</Text>
            </InputGroupEnd>
          </InputGroup>
        )}
      </Field>
      <InputGroup testID="locked">
        <InputGroupStart>
          <Text className="text-sm text-hozo-text-muted">@</Text>
        </InputGroupStart>
        <Input accessibilityLabel="Handle" defaultValue="ada" disabled />
      </InputGroup>
    </View>
  )
}

export const Default: StoryObj = { render: () => <Fields /> }

export const RightToLeft: StoryObj = {
  render: () => (
    <div dir="rtl">
      <Fields />
    </div>
  ),
}
