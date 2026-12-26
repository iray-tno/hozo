import { View } from '@hozo/core'
import type { ReactNode } from 'react'

export function Page({ children }: { children: ReactNode; top?: number }) {
  return <View className="flex-1">{children}</View>
}
