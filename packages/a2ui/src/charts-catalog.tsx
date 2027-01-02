import { BarChart, DonutChart, LineChart, PieChart } from '@hozo/charts'
import { hozoA2uiMessages, Text, useHozoMessage, View } from '@hozo/core'
import {
  NativeSelect,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@hozo/ui'
import type { ReactNode } from 'react'
import type { z } from 'zod'
import type { A2uiBasicCatalogOptions } from './basic-catalog.tsx'
import { Slot } from './basic-context.tsx'
import {
  type BarChartSchema,
  barChartEntry,
  lineChartEntry,
  matchesChartRows,
  type PieChartSchema,
  pieChartEntry,
  pieRowsState,
  uniqueRowKeys,
} from './chart-data.ts'
import { hozoChartsSchemaCatalog } from './charts-schemas.ts'
import {
  type A2uiCatalog,
  type A2uiCatalogComponent,
  type A2uiPresenterProps,
  defineA2uiComponent,
  extendA2uiCatalog,
} from './engine.ts'
import { createHozoUiCatalog, hozoUiCatalog } from './hozo-catalog.tsx'

export { HOZO_A2UI_CHARTS_CATALOG_ID } from './charts-schemas.ts'

// A component, not a function the presenters call: its colours follow dark
// mode, which on Native compiles to a hook.
function ChartFrame({
  title,
  hidden,
  rows,
  draw,
}: {
  title: string
  hidden: boolean | undefined
  rows: Record<string, unknown>[] | 'invalid' | 'zero' | undefined
  draw: (data: Record<string, unknown>[]) => ReactNode
}) {
  const say = useHozoMessage(hozoA2uiMessages)
  return (
    // The body tone reaches the chart's axes, as it reaches the text of
    // every other component, and follows dark mode with the theme.
    <View aria-hidden={hidden} className="text-hozo-text-body">
      <Text className="font-semibold text-hozo-text">{title}</Text>
      {rows === undefined ? (
        <Text>{say('hozo.a2ui.waiting')}</Text>
      ) : rows === 'invalid' ? (
        <Text>{say('hozo.a2ui.invalidChart')}</Text>
      ) : rows === 'zero' ? (
        <Text>{say('hozo.a2ui.noPositive')}</Text>
      ) : rows.length === 0 ? (
        <Text>{say('hozo.a2ui.noData')}</Text>
      ) : (
        draw(rows)
      )}
    </View>
  )
}

type BarProps = z.infer<typeof BarChartSchema>

// Browsing the chart is not a commit. Use a separate labelled control so
// pointer inspection and screen reader adjustment never dispatch an action.
function BarDetails({ data, args }: { data: Record<string, unknown>[]; args: A2uiPresenterProps }) {
  const { rowKey, selectionLabel, series, x, action } = args.props as BarProps
  if (!rowKey || !selectionLabel) return null
  const choices = data.flatMap((row) =>
    series.flatMap((column) => {
      const amount = row[column.key]
      if (amount === null) return []
      const pair = [row[rowKey] as string, column.key]
      const category = row[x.key] as string
      return [
        {
          pair,
          category,
          column,
          amount: String(amount),
          value: JSON.stringify(pair),
          label: `${category} — ${column.label}: ${amount}`,
        },
      ]
    }),
  )
  if (!choices.length) return null
  const selected = args.props.selection
  const current =
    Array.isArray(selected) && selected.length === 2
      ? choices.find(({ pair }) => pair[0] === selected[0] && pair[1] === selected[1])
      : undefined
  return (
    <>
      <NativeSelect
        accessibilityLabel={selectionLabel}
        placeholder={selectionLabel}
        options={choices.map(({ value, label }) => ({ value, label }))}
        value={current?.value ?? ''}
        onValueChange={(value) => {
          const choice = choices.find((item) => item.value === value)
          if (!choice || choice === current) return
          if (args.write('selection', choice.pair) && action) args.dispatch(action)
        }}
      />
      {current ? (
        <Table accessibilityLabel={selectionLabel}>
          <TableHeader>
            <TableRow>
              <TableHead>{x.label}</TableHead>
              <TableHead>{current.column.label}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>{current.category}</TableCell>
              <TableCell>{current.amount}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      ) : null}
    </>
  )
}

function cartesian(Chart: typeof BarChart | typeof LineChart) {
  return (args: A2uiPresenterProps) => {
    const { props, accessibility } = args
    // Check just the columns this chart
    // reads: another chart may use different columns at the same path.
    const { title, x, series, rowKey } = props as Omit<BarProps, 'rows' | 'selection'>
    const rows = props.rows
    const checked =
      rows === undefined ||
      (matchesChartRows(rows, x, series) && (!rowKey || uniqueRowKeys(rows, rowKey)))
        ? rows
        : 'invalid'
    return (
      <ChartFrame
        title={title}
        hidden={accessibility.hidden}
        rows={checked}
        draw={(data) => (
          <>
            <Chart accessibilityLabel={title} data={data} x={x} series={series} height={240} />
            {rowKey ? <BarDetails data={data} args={args} /> : null}
          </>
        )}
      />
    )
  }
}

function withChartSlot(component: A2uiCatalogComponent): A2uiCatalogComponent {
  const Presenter = component.presenter
  return {
    ...component,
    presenter: (args) => (
      <Slot
        name={component.name}
        variant={args.props.variant}
        weight={typeof args.props.weight === 'number' ? args.props.weight : undefined}
        hidden={args.accessibility.hidden}
      >
        <Presenter {...args} />
      </Slot>
    ),
  }
}

const CHART_COMPONENTS: readonly A2uiCatalogComponent[] = [
  defineA2uiComponent({ ...barChartEntry, presenter: cartesian(BarChart) }),
  defineA2uiComponent({ ...lineChartEntry, presenter: cartesian(LineChart) }),
  defineA2uiComponent({
    ...pieChartEntry,
    presenter: ({ props, accessibility }) => {
      const { title, category, value, variant } = props as Omit<
        z.infer<typeof PieChartSchema>,
        'rows'
      >
      const Chart = variant === 'donut' ? DonutChart : PieChart
      const rows = props.rows === undefined ? undefined : pieRowsState(props.rows, category, value)
      return (
        <ChartFrame
          title={title}
          hidden={accessibility.hidden}
          rows={rows}
          draw={(data) => (
            <Chart accessibilityLabel={title} data={data} x={category} value={value} height={240} />
          )}
        />
      )
    },
  }),
].map(withChartSlot)

export function createHozoChartsCatalog(options: A2uiBasicCatalogOptions = {}): A2uiCatalog {
  return extendA2uiCatalog(createHozoUiCatalog(options), {
    id: hozoChartsSchemaCatalog.id,
    description: hozoChartsSchemaCatalog.description,
    components: CHART_COMPONENTS,
  })
}

export const hozoChartsCatalog = extendA2uiCatalog(hozoUiCatalog, {
  id: hozoChartsSchemaCatalog.id,
  description: hozoChartsSchemaCatalog.description,
  components: CHART_COMPONENTS,
})
