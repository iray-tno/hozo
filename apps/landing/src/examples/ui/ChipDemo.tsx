import { Text, View } from '@hozo/core'
import { Chip } from '@hozo/ui'
import { useState } from 'react'

export function ChipDemo() {
  const [skills, setSkills] = useState(['TypeScript', 'Rust', 'Swift'])
  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-2">
        <Chip defaultSelected>Open now</Chip>
        <Chip defaultSelected={false}>Free delivery</Chip>
        <Chip defaultSelected={false} disabled>
          Sold out
        </Chip>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        {skills.map((skill) => (
          <Chip key={skill} onRemove={() => setSkills(skills.filter((s) => s !== skill))}>
            {skill}
          </Chip>
        ))}
        {skills.length === 0 ? (
          <Text className="text-sm text-hozo-text-muted">No skills left.</Text>
        ) : null}
      </View>
    </View>
  )
}
