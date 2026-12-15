// The kit every Native chart is made from, bound to the Native box. Each
// chart group is made from it in a module of its own, which loads only its
// own layout: Metro does not tree-shake, and @hozo/metro rewrites an import
// from the entry to the module that makes the name (#2482).

import { BrushBox } from './brush-box.native.tsx'
import { ChartBox } from './chart-box.native.tsx'
import { createChartKit } from './charts.tsx'
import { useSystemScheme } from './color-scheme.native.ts'
import { useSurroundingInk } from './ink.native.ts'
import { useReducedMotion } from './reduced-motion.native.ts'

export const kit = createChartKit(
  ChartBox,
  useSystemScheme,
  useReducedMotion,
  BrushBox,
  useSurroundingInk,
)
