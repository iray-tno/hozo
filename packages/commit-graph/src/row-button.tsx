// The Web half of a row that can be selected: a button with nothing of the
// browser's look but its focus ring.

import type { CSSProperties } from 'react'
import type { RowButtonProps } from './commit-graph.tsx'

const RESET: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'stretch',
  boxSizing: 'border-box',
  width: '100%',
  margin: 0,
  border: 0,
  borderRadius: 0,
  font: 'inherit',
  color: 'inherit',
  textAlign: 'start',
  cursor: 'pointer',
  // Inside the row, since the rows touch and the list may clip.
  outlineOffset: -2,
}

export function RowButton({
  label,
  selected,
  expands,
  background,
  padding,
  onPress,
  children,
}: RowButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={expands ? undefined : selected}
      aria-expanded={expands ? selected : undefined}
      onClick={onPress}
      style={{ ...RESET, background, padding: `0 ${padding}px` }}
    >
      {children}
    </button>
  )
}
