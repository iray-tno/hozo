// A region to drag inside a scroll view, which could take the touch instead.
// `scripts/annotator-drag.mjs` does it with a finger, on both platforms.

import { Text, View } from '@hozo/core'
import { ImageAnnotator } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { withScene } from './scene.tsx'

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function AnnotatorDrag() {
  const [changes, setChanges] = useState(0)
  return (
    <View>
      <Text>{`Changes: ${changes}`}</Text>
      <ImageAnnotator
        src={PIXEL}
        alt="Plan"
        aspectRatio={4 / 3}
        defaultSelectedId="zone"
        defaultAnnotations={[
          { id: 'zone', kind: 'rect', label: 'Zone', x: 0.1, y: 0.1, width: 0.3, height: 0.3 },
        ]}
        onAnnotationsChange={() => setChanges((count) => count + 1)}
      />
      <View className="h-96" />
    </View>
  )
}

const meta = {
  title: 'Diagnostics/Annotator drag',
  component: AnnotatorDrag,
  decorators: [withScene],
} satisfies Meta<typeof AnnotatorDrag>
export default meta
export const Default: StoryObj<typeof meta> = {}
