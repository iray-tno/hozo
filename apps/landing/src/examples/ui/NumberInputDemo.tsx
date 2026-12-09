import { Text, View } from '@hozo/core'
import { NumberInput } from '@hozo/ui'
import { useState } from 'react'

export function NumberInputDemo() {
  const [guests, setGuests] = useState<number | null>(2)
  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text className="text-sm font-medium text-hozo-text">Guests</Text>
        <NumberInput
          accessibilityLabel="Guests"
          value={guests}
          onValueChange={setGuests}
          min={1}
          max={8}
        />
        <Text className="text-sm text-hozo-text-body">
          {guests === null ? 'No number of guests yet' : `A table for ${guests}`}
        </Text>
      </View>
      <View className="gap-2">
        <Text className="text-sm font-medium text-hozo-text">Hours</Text>
        <NumberInput accessibilityLabel="Hours" defaultValue={1.5} min={0} step={0.5} />
      </View>
    </View>
  )
}
