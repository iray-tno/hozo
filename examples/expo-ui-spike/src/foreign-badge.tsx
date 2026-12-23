// Foreign React Native component outside `@hozo/core` (simulating a third-party
// RN widget, map, chart, or legacy RN subtree). Hozo's `@expo/ui` lowering
// bridges this child with `<RNHostView matchContents>` inside the enclosing `<Host>`.

import { createElement } from 'react'

export interface ForeignSyncBadgeProps {
  status: string
  savedCount: number
}

export function ForeignSyncBadge(props: ForeignSyncBadgeProps) {
  return createElement('rn-foreign-sync-badge', props)
}
