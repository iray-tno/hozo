import { View } from '@hozo/core'
import { CheckboxGroup } from '@hozo/ui'
import { useState } from 'react'

const days = [
  { value: 'mon', label: 'Monday' },
  { value: 'tue', label: 'Tuesday' },
  { value: 'wed', label: 'Wednesday' },
  { value: 'sun', label: 'Sunday (closed)', disabled: true },
]

export function CheckboxGroupDemo() {
  const [chosen, setChosen] = useState(['mon'])
  return (
    <View className="w-full max-w-md">
      <CheckboxGroup
        label="Delivery days"
        description="We deliver in the morning."
        selectAllLabel="Every day"
        options={days}
        value={chosen}
        onValueChange={setChosen}
        error={chosen.length === 0 ? 'Choose at least one day.' : undefined}
      />
    </View>
  )
}
