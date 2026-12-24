import type { Decorator } from '@storybook/react-native'
import { ScrollView, View } from 'react-native'

export const sceneLabel = (id: string) => `Showcase ${id}`

/**
 * A story of a whole package, scrolled, with the label the `ui-docs` walk
 * waits for (`PACKAGE_SCENES` in `scripts/ui-docs-evidence.mjs`). The label is
 * on a one-point element beside the demo, as in `UiDocs.stories.tsx`: on the
 * box around it, it would hide the demo from a screen reader on iOS.
 */
export const withScene: Decorator = (Story, { id }) => (
  <View style={{ flex: 1 }}>
    <Marker id={id} />
    <ScrollView keyboardShouldPersistTaps="handled">
      <Story />
    </ScrollView>
  </View>
)

/** The same without scrolling, for a demo that a finger pans itself. */
export const withStillScene: Decorator = (Story, { id }) => (
  <View style={{ flex: 1 }}>
    <Marker id={id} />
    <Story />
  </View>
)

function Marker({ id }: { id: string }) {
  return <View accessible accessibilityLabel={sceneLabel(id)} style={{ width: 1, height: 1 }} />
}
