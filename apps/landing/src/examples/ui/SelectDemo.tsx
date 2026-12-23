import { View } from '@hozo/core'
import { Field, Select } from '@hozo/ui'
import { useState } from 'react'

const languages = [
  {
    label: 'Asia',
    options: [
      { value: 'ja', label: '日本語', description: 'Japanese' },
      { value: 'ko', label: '한국어', description: 'Korean' },
    ],
  },
  {
    label: 'Europe',
    options: [
      { value: 'fr', label: 'Français', description: 'French' },
      { value: 'it', label: 'Italiano', description: 'Italian, coming soon', disabled: true },
    ],
  },
]

export function SelectDemo() {
  const [language, setLanguage] = useState('')
  return (
    <View className="w-full max-w-md">
      <Field label="Language" description="For menus and messages">
        {(control) => (
          <Select
            {...control}
            options={languages}
            value={language}
            onValueChange={setLanguage}
            placeholder="Choose a language"
          />
        )}
      </Field>
    </View>
  )
}
