// Shared row context between the full and windowed Native halves of
// SortableList so SortableHandle works identically in both without a cycle.

import type { SortableLayout, SortablePoint } from '@hozo/behaviors'
import { createContext } from 'react'
import type { ViewHost } from './sortable-scroll.native.ts'

export interface RowContext {
  index: number
  count: number
  layout: SortableLayout
  /** A drag goes across the list as well as along it. */
  bothWays: boolean
  /** The other lists of the scope that take rows. */
  others: { id: string; label: string; target: boolean }[]
  handleRef: (handle: ViewHost | null) => void
  lifted: boolean
  disabled: boolean
  begin: (handle: ViewHost | null, at: SortablePoint) => boolean
  drag: (delta: SortablePoint) => void
  end: () => void
  cancel: () => void
  act: (name: string, restore?: () => void) => void
}

export const SortableRowContext = createContext<RowContext | null>(null)
