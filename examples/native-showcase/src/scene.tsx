import type { Decorator } from '@storybook/react-native'
import { ScrollView, View } from 'react-native'
import { sceneLabel } from './scene-label.ts'

/**
 * A story of a whole package, scrolled, with the label the `ui-docs` walk
 * waits for (`PACKAGE_SCENES` in `scripts/ui-docs-evidence.mjs`). The label is
 * on a one-point element beside the demo, as in `ui-docs/Preview.tsx`: on the
 * box around it, it would hide the demo from a screen reader on iOS.
 */
export const withScene: Decorator = (Story, { id, title }) => (
  <View style={{ flex: 1 }}>
    <Marker label={sceneLabel(title, id)} />
    <ScrollView keyboardShouldPersistTaps="handled">
      <Story />
    </ScrollView>
  </View>
)

/** The same without scrolling, for a demo that a finger pans itself. */
export const withStillScene: Decorator = (Story, { id, title }) => (
  <View style={{ flex: 1 }}>
    <Marker label={sceneLabel(title, id)} />
    <Story />
  </View>
)

function Marker({ label }: { label: string }) {
  return <View accessible accessibilityLabel={label} style={{ width: 1, height: 1 }} />
}
