/** Which column a table is sorted by, and which way (#3004). */

export type HozoSortDirection = 'ascending' | 'descending'

export interface HozoTableSort<Column extends string = string> {
  column: Column
  direction: HozoSortDirection
}

/**
 * After a press on a column's header: another column starts ascending, and the
 * same one turns round. There is no third press back to "unsorted", which would
 * leave the rows in an order no header explains.
 */
export function nextTableSort<Column extends string>(
  sort: HozoTableSort<Column> | null | undefined,
  column: Column,
): HozoTableSort<Column> {
  const turn = sort?.column === column && sort.direction === 'ascending'
  return { column, direction: turn ? 'descending' : 'ascending' }
}
