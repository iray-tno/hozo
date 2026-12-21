// Shared row context between the full and windowed Web halves of SortableList
// so SortableHandle works identically in both without a circular import.

import type { SortablePoint } from '@hozo/behaviors'
import { createContext, type KeyboardEvent } from 'react'

export interface RowContext {
  key: string
  index: number
  /** A drag goes across the list as well as along it. */
  bothWays: boolean
  lifted: boolean
  disabled: boolean
  instructions: string
  handleRef: (node: HTMLButtonElement | null) => void
  begin: (at: SortablePoint) => boolean
  drag: (delta: SortablePoint) => void
  end: () => void
  cancel: () => void
  onKey: (event: KeyboardEvent<HTMLButtonElement>) => void
}

export const SortableRowContext = createContext<RowContext | null>(null)
