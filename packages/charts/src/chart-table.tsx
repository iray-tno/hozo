// The accessible equivalent of a chart: a table of its data (RFC 015 §5).
//
// Built from the model's categories and values, never from the marks: a
// reader wants "March, Online: 90", not the height of a rectangle. It goes
// through @hozo/semantics' table, so Web gets `<table>` and Native the
// table semantics that component already gives a screen reader.

import { HozoTable, HozoTableCell, HozoTableRow, HozoTableSection } from '@hozo/semantics'
import type { ChartModel, ChartSeries } from './model.ts'
import { NO_VALUE } from './no-value.ts'

export interface ChartTableProps {
  model: ChartModel
  series: readonly ChartSeries[]
  accessibilityLabel: string
  /** The header of the category column. */
  categoryLabel?: string
  format?: (value: number) => string
}

export function ChartTable({
  model,
  series,
  accessibilityLabel,
  categoryLabel = 'Category',
  format = String,
}: ChartTableProps) {
  if (model.grid)
    return <GridTable {...{ model, series, accessibilityLabel, categoryLabel, format }} />
  return (
    <HozoTable accessibilityLabel={accessibilityLabel}>
      <HozoTableSection section="header">
        <HozoTableRow>
          <HozoTableCell head scope="col">
            {categoryLabel}
          </HozoTableCell>
          {model.xColumn?.inTable ? (
            <HozoTableCell head scope="col">
              {model.xColumn.label}
            </HozoTableCell>
          ) : null}
          {model.tree ? (
            <HozoTableCell head scope="col">
              Group
            </HozoTableCell>
          ) : null}
          {model.sankey ? (
            <HozoTableCell head scope="col">
              To
            </HozoTableCell>
          ) : null}
          {series.map((entry) => (
            <HozoTableCell key={entry.key} head scope="col">
              {entry.label}
            </HozoTableCell>
          ))}
        </HozoTableRow>
      </HozoTableSection>
      <HozoTableSection section="body">
        {model.categories.map((category, datum) => (
          // Categories may repeat; the row's position is its identity.
          // biome-ignore lint/suspicious/noArrayIndexKey: rows follow the data's order
          <HozoTableRow key={datum}>
            <HozoTableCell head scope="row">
              {category}
            </HozoTableCell>
            {model.xColumn?.inTable ? (
              <HozoTableCell>{model.xColumn.values[datum]}</HozoTableCell>
            ) : null}
            {model.tree ? (
              <HozoTableCell>
                {model.categories[model.tree.parent[datum] ?? -1] ?? model.tree.rootLabel}
              </HozoTableCell>
            ) : null}
            {model.sankey ? (
              <HozoTableCell>
                {model.sankey.nodes[model.sankey.to[datum] ?? -1]?.name ?? ''}
              </HozoTableCell>
            ) : null}
            {series.map((entry, index) => {
              const value = model.values[index]?.[datum]
              return (
                <HozoTableCell key={entry.key}>
                  {value === undefined ? NO_VALUE : (entry.format ?? format)(value)}
                </HozoTableCell>
              )
            })}
          </HozoTableRow>
        ))}
      </HozoTableSection>
    </HozoTable>
  )
}

/**
 * A heatmap's table: the grid itself, a row per row and a column per
 * column, so a reader moves through it as the cells are laid out and hears
 * each cell with its row and column headers.
 */
function GridTable({
  model,
  series,
  accessibilityLabel,
  categoryLabel = 'Category',
  format = String,
}: ChartTableProps) {
  const grid = model.grid
  if (!grid) return null
  const read = series[0]?.format ?? format
  const cells = model.values[0] ?? []
  const width = grid.columns.length
  return (
    <HozoTable accessibilityLabel={accessibilityLabel}>
      <HozoTableSection section="header">
        <HozoTableRow>
          <HozoTableCell head scope="col">
            {categoryLabel}
          </HozoTableCell>
          {grid.columns.map((column, c) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: columns follow the data's order
            <HozoTableCell key={c} head scope="col">
              {column}
            </HozoTableCell>
          ))}
        </HozoTableRow>
      </HozoTableSection>
      <HozoTableSection section="body">
        {grid.rows.map((row, r) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows follow the data's order
          <HozoTableRow key={r}>
            <HozoTableCell head scope="row">
              {row}
            </HozoTableCell>
            {grid.columns.map((_, c) => {
              const value = cells[r * width + c]
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: columns follow the data's order
                <HozoTableCell key={c}>
                  {value === undefined ? NO_VALUE : read(value)}
                </HozoTableCell>
              )
            })}
          </HozoTableRow>
        ))}
      </HozoTableSection>
    </HozoTable>
  )
}
