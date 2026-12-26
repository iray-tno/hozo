import type { ReactNode } from 'react'
import { KeyboardAvoidingView, ScrollView } from 'react-native'

export function Page({ children, top = 0 }: { children: ReactNode; top?: number }) {
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
