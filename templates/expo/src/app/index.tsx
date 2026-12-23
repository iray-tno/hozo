import { Heading, ScrollView, Text, View } from '@hozo/core'
import { Button, Card } from '@hozo/ui'

import { useGuests } from '../guests.tsx'

export default function Home() {
  const { guests } = useGuests()
  return (
    // On iOS 26 a screen starts behind the header; this moves its content below it.
    <ScrollView
      className="flex-1 bg-hozo-surface-sunken"
      contentInsetAdjustmentBehavior="automatic"
    >
      <View className="w-full max-w-xl gap-4 self-center p-4">
        <Heading level={1} className="text-2xl font-bold text-hozo-text">
          Who is coming?
        </Heading>
        {guests.length === 0 ? (
          <Text className="text-hozo-text-muted">Nobody yet. Invite someone.</Text>
        ) : (
          guests.map((email) => (
            <Card key={email}>
              <Text className="text-hozo-text">{email}</Text>
            </Card>
          ))
        )}
        <Button href="/invite">Invite a guest</Button>
      </View>
    </ScrollView>
  )
}
