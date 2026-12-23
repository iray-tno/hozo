import { Text, View } from '@hozo/core'
import { Button, Field, Input, InputGroup, InputGroupEnd, InputGroupStart } from '@hozo/ui'
import { useState } from 'react'

export function InputGroupDemo() {
  const [site, setSite] = useState('hozo.dev')
  const wrong = /\s/.test(site)
  return (
    <View className="w-full max-w-md">
      <Field
        label="Site address"
        description="What comes after https://"
        error={wrong ? 'An address has no spaces.' : undefined}
      >
        {(control) => (
          <InputGroup>
            <InputGroupStart>
              <Text className="text-sm text-hozo-text-muted">https://</Text>
            </InputGroupStart>
            <Input {...control} inputMode="url" value={site} onChangeText={setSite} />
            <InputGroupEnd>
              <Button size="sm" onPress={() => setSite('')}>
                Clear
              </Button>
            </InputGroupEnd>
          </InputGroup>
        )}
      </Field>
    </View>
  )
}
