import { ScrollView } from '@hozo/core'
import { useRouter } from 'expo-router'

import { ContactForm } from '../ContactForm.tsx'
import { useGuests } from '../guests.tsx'

export default function Invite() {
  const router = useRouter()
  const { invite } = useGuests()
  return (
    <ScrollView
      className="flex-1 bg-hozo-surface"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
    >
      <ContactForm
        onSend={(email) => {
          invite(email)
          router.dismissTo('/')
        }}
      />
    </ScrollView>
  )
}
