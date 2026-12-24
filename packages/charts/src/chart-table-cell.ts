import type { CSSProperties } from 'react'

/**
 * Room between the columns of a table shown with `showTable`: with none, a
 * header as wide as its column runs into the next, "MonthOnline". A header
 * starts where its column does, where a browser would centre it.
 */
export const CELL: CSSProperties = { paddingBlock: 2, paddingInlineEnd: 16, textAlign: 'start' }
