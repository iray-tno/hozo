import { useSystemScheme } from './color-scheme.native.ts'
import { createSparkline } from './sparkline.tsx'

// react-native-svg takes the name as a view prop; the view must also be one element.
export const Sparkline = createSparkline(
  { accessible: true, accessibilityRole: 'image' },
  useSystemScheme,
)
