import { View } from '@hozo/core'
import { type ImageAnnotation, ImageAnnotator } from '@hozo/ui'

const FLOOR_PLAN_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#f8fafc"/><rect x="36" y="36" width="568" height="288" fill="none" stroke="#94a3b8" stroke-width="4"/><line x1="280" y1="36" x2="280" y2="324" stroke="#cbd5e1" stroke-width="3"/><line x1="280" y1="180" x2="604" y2="180" stroke="#cbd5e1" stroke-width="3"/><text x="56" y="76" font-family="sans-serif" font-size="18" fill="#475569">Studio</text><text x="304" y="76" font-family="sans-serif" font-size="18" fill="#475569">Utility</text><text x="304" y="218" font-family="sans-serif" font-size="18" fill="#475569">Storage</text></svg>',
  )

const initialAnnotations: ImageAnnotation[] = [
  {
    id: 'door',
    kind: 'pin',
    x: 0.24,
    y: 0.45,
    label: 'North entry clearance',
    note: 'Verify 900mm door swing.',
    tone: 'accent',
  },
  {
    id: 'panel',
    kind: 'rect',
    x: 0.56,
    y: 0.22,
    width: 0.28,
    height: 0.24,
    label: 'Electrical panel zone',
    note: 'Keep 1m clearance in front of breakers.',
    tone: 'danger',
  },
]

export function ImageAnnotatorDemo() {
  return (
    <View className="w-full max-w-2xl">
      <ImageAnnotator
        title="Floor plan — Level 2"
        src={FLOOR_PLAN_URI}
        alt="Level 2 studio, utility, and storage floor plan"
        defaultAnnotations={initialAnnotations}
        defaultSelectedId="door"
      />
    </View>
  )
}
