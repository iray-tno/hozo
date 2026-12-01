import { BarChart, DonutChart, LineChart, Sparkline } from '@hozo/charts'
import {
  Header,
  Heading,
  Main,
  Paragraph,
  Section,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  View,
} from '@hozo/core'
import { Alert, Badge, Button, Card, Dialog, SegmentedControl, Stack } from '@hozo/ui'
import { useState } from 'react'

import { CATEGORIES, CHANNELS, count, money, ORDERS, type Order, REVENUE } from './data.ts'
import { OrderForm } from './OrderForm.tsx'
import { ReportSettings } from './ReportSettings.tsx'

const RANGES = [
  { value: '3', label: '3 months' },
  { value: '6', label: '6 months' },
  { value: '12', label: '12 months' },
]

const SERIES = [
  { key: 'online', label: 'Online' },
  { key: 'store', label: 'In store' },
]

const STATUS_TONE = { Paid: 'accent', Shipped: 'neutral', Refunded: 'danger' } as const

const title = 'text-lg font-semibold text-hozo-text'
const muted = 'text-sm text-hozo-text-muted'
const cell = 'border-b border-hozo-border-subtle px-3 py-2 text-left text-sm text-hozo-text-body'
const headCell =
  'border-b border-hozo-border px-3 py-2 text-left text-xs font-semibold uppercase text-hozo-text-muted'

export default function App() {
  const [range, setRange] = useState('6')
  const [orders, setOrders] = useState<readonly Order[]>(ORDERS)
  const [ordering, setOrdering] = useState(false)
  const [placed, setPlaced] = useState<Order | null>(null)

  const months = REVENUE.slice(-Number(range))
  const totals = months.map((month) => month.online + month.store)
  const revenue = totals.reduce((sum, value) => sum + value, 0)
  const online = months.reduce((sum, month) => sum + month.online, 0)
  const growth = (totals[totals.length - 1] / totals[0] - 1) * 100

  const kpis = [
    { label: 'Revenue', value: money(revenue), trend: totals },
    {
      label: 'Online share',
      value: `${Math.round((online / revenue) * 100)}%`,
      trend: months.map((m) => m.online),
    },
    {
      label: 'Growth over the range',
      value: `${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`,
      trend: totals,
    },
    {
      label: 'Orders this week',
      value: count(orders.length),
      trend: [3, 5, 4, 6, 5, 7, orders.length],
    },
  ]

  function place(order: Order) {
    setOrders((current) => [order, ...current])
    setPlaced(order)
    setOrdering(false)
  }

  return (
    <View className="min-h-screen bg-hozo-surface-sunken text-hozo-text">
      <Header className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-hozo-border bg-hozo-surface px-6 py-4">
        <View>
          <Heading level={1} className="text-2xl font-bold text-hozo-text">
            Sales overview
          </Heading>
          <Paragraph className={muted}>Bean &amp; Leaf Coffee, all stores</Paragraph>
        </View>
        {/* `shrink`: a View, like one on React Native, does not shrink unless
            asked, so on a phone the row would not wrap. */}
        <View className="flex shrink flex-row flex-wrap items-center gap-2">
          <SegmentedControl
            options={RANGES}
            accessibilityLabel="Range"
            value={range}
            onValueChange={setRange}
          />
          <Button tone="accent" onPress={() => setOrdering(true)}>
            New order
          </Button>
        </View>
      </Header>

      <Main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
        {placed && (
          <Alert live="polite">
            Order {placed.id} for {placed.customer} was placed: {money(placed.total)}.
          </Alert>
        )}

        <Section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label}>
              <Stack gap="tight">
                <Text className={muted}>{kpi.label}</Text>
                {/* A sparkline is word-sized, so it sits beside the number it
                    explains. Four to a row, the cards are too narrow for a
                    longer number and a line side by side, so every card
                    stacks them alike rather than only the one that wraps. */}
                <View className="flex flex-row flex-wrap items-end justify-between gap-x-4 gap-y-2 lg:flex-col lg:items-start">
                  <Text className="text-2xl font-bold text-hozo-text">{kpi.value}</Text>
                  <Sparkline accessibilityLabel={`${kpi.label}, trend`} values={kpi.trend} />
                </View>
              </Stack>
            </Card>
          ))}
        </Section>

        <Section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <Stack gap="normal">
              <Heading level={2} className={title}>
                Revenue by month
              </Heading>
              <LineChart
                accessibilityLabel="Revenue by month, online and in store"
                data={months}
                x={{ key: 'month', label: 'Month' }}
                y={{ label: 'Revenue', format: money }}
                series={SERIES}
                height={260}
                points
              />
            </Stack>
          </Card>
          <Card>
            <Stack gap="normal">
              <Heading level={2} className={title}>
                Orders by channel
              </Heading>
              <DonutChart
                accessibilityLabel="Orders by channel"
                data={CHANNELS}
                x={{ key: 'channel' }}
                value={{ key: 'orders', label: 'Orders', format: count }}
                height={260}
              />
            </Stack>
          </Card>
        </Section>

        <Section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <Stack gap="normal">
              <Heading level={2} className={title}>
                Units by category
              </Heading>
              <BarChart
                accessibilityLabel="Units sold by category"
                data={CATEGORIES}
                x={{ key: 'category', label: 'Category' }}
                y={{ label: 'Units', format: count }}
                series={[{ key: 'units', label: 'Units' }]}
                height={260}
              />
            </Stack>
          </Card>
          {/* `min-w-0`: a grid item is otherwise as wide as the table, and on a
              phone the page scrolls sideways instead of the table. */}
          <Card className="min-w-0">
            <Stack gap="normal">
              <Heading level={2} className={title}>
                Recent orders
              </Heading>
              <View className="overflow-x-auto">
                <Table accessibilityLabel="Recent orders" className="w-full border-collapse">
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col" className={headCell}>
                        Order
                      </TableHead>
                      <TableHead scope="col" className={headCell}>
                        Customer
                      </TableHead>
                      <TableHead scope="col" className={headCell}>
                        Product
                      </TableHead>
                      <TableHead scope="col" className={headCell}>
                        Total
                      </TableHead>
                      <TableHead scope="col" className={headCell}>
                        Status
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className={cell}>{order.id}</TableCell>
                        <TableCell className={cell}>{order.customer}</TableCell>
                        <TableCell className={cell}>
                          {order.quantity} × {order.product}
                        </TableCell>
                        <TableCell className={cell}>{money(order.total)}</TableCell>
                        <TableCell className={cell}>
                          <Badge tone={STATUS_TONE[order.status]}>{order.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </View>
            </Stack>
          </Card>
        </Section>

        <ReportSettings />
      </Main>

      <Dialog open={ordering} onClose={() => setOrdering(false)} accessibilityLabel="New order">
        <OrderForm
          nextId={`#${1048 + orders.length - ORDERS.length + 1}`}
          onPlace={place}
          onCancel={() => setOrdering(false)}
        />
      </Dialog>
    </View>
  )
}
