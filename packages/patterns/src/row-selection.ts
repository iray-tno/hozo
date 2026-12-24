/**
 * Which rows of a table are chosen, and the box that means all of them (#3004).
 *
 * The rules are `CheckboxGroup`'s: a disabled row keeps what it has and does
 * not count towards "all", and a chosen row that is not in `rows` -- filtered
 * out, or on another page -- stays chosen. So "select all" is about the rows
 * that are shown.
 */

import { useState } from 'react'
import { allState, toggleAll, toggleOne } from './checkbox-group-state.ts'
import type { HozoCheckedState } from './toggle.tsx'

export interface HozoSelectableRow<T> {
  /** What identifies the row. Compared by identity, so a string or a number. */
  value: T
  /** Keeps its state, and does not count towards "all". */
  disabled?: boolean
}

export interface HozoRowSelectionOptions<T> {
  /** The rows shown, in the order they are shown. */
  rows: readonly HozoSelectableRow<T>[]
  value?: readonly T[]
  defaultValue?: readonly T[]
  /** The whole choice, in the order of the rows. */
  onValueChange?: (value: T[]) => void
}

/** What a checkbox in the table takes. */
export interface HozoRowSelectionBox {
  checked: HozoCheckedState
  disabled: boolean
  onCheckedChange: () => void
}

export interface HozoRowSelection<T> {
  value: readonly T[]
  /** For the box in the header: `mixed` while only some rows are chosen. */
  all: HozoRowSelectionBox
  /** For the box in one row. */
  row: (value: T) => HozoRowSelectionBox
}

export function useRowSelection<T>({
  rows,
  value,
  defaultValue,
  onValueChange,
}: HozoRowSelectionOptions<T>): HozoRowSelection<T> {
  const [own, setOwn] = useState<readonly T[]>(defaultValue ?? [])
  const chosen = value ?? own
  const change = (next: T[]) => {
    if (value === undefined) setOwn(next)
    onValueChange?.(next)
  }
  return {
    value: chosen,
    all: {
      checked: allState(rows, chosen),
      disabled: rows.every((row) => row.disabled),
      onCheckedChange: () => change(toggleAll(rows, chosen)),
    },
    row: (one) => ({
      checked: chosen.includes(one),
      disabled: rows.some((row) => row.value === one && row.disabled === true),
      onCheckedChange: () => change(toggleOne(rows, chosen, one)),
    }),
  }
}
