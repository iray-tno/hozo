// Two surfaces an agent described in A2UI messages, drawn with Hozo. A
// stand-in answers for the agent, so neither needs a server.

import { A2uiSurface, type AgentToRendererMessage, createA2uiStore } from '@hozo/a2ui'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { hozoChartsCatalog } from '@hozo/a2ui/charts'
import { HOZO_A2UI_CHARTS_CATALOG_ID } from '@hozo/a2ui/charts/schemas'
import { HOZO_A2UI_CATALOG_ID } from '@hozo/a2ui/schemas'
import { View } from '@hozo/core'
import { useState } from 'react'

const form: AgentToRendererMessage = {
  version: '1.0',
  createSurface: {
    surfaceId: 'booking',
    catalogId: HOZO_A2UI_CATALOG_ID,
    components: [
      { id: 'root', component: 'Card', children: ['body'] },
      { id: 'body', component: 'Stack', children: ['title', 'name', 'seats', 'book'] },
      { id: 'title', component: 'Text', variant: 'heading', text: 'Book a table' },
      {
        id: 'name',
        component: 'TextField',
        label: 'Name',
        value: { '@path': '/name' },
        checks: [
          {
            condition: { '@call': 'required', args: { value: { '@path': '/name' } } },
            message: 'Enter a name for the booking.',
          },
        ],
      },
      {
        id: 'seats',
        component: 'RadioGroup',
        label: 'Table',
        value: { '@path': '/seats' },
        options: [
          { label: 'For two', value: '2' },
          { label: 'For four', value: '4' },
        ],
      },
      {
        id: 'book',
        component: 'Button',
        label: 'Book',
        tone: 'accent',
        action: {
          event: {
            name: 'book',
            context: { name: { '@path': '/name' }, seats: { '@path': '/seats' } },
          },
        },
      },
    ],
    dataModel: { name: 'Aki', seats: '2' },
  },
}

const confirmation = ({ name, seats }: Record<string, unknown>): AgentToRendererMessage => ({
  version: '1.0',
  updateComponents: {
    surfaceId: 'booking',
    components: [
      { id: 'body', component: 'Stack', children: ['done'] },
      {
        id: 'done',
        component: 'Alert',
        live: 'polite',
        text: `Booked a table for ${seats}, under ${name}.`,
      },
    ],
  },
})

function createBooking() {
  const store = createA2uiStore({
    catalogs: [hozoUiCatalog],
    onAction: ({ action }) => {
      // The form's own checks, before the agent is asked.
      if (Object.keys(store.validateSurface('booking')).length > 0) return
      store.processMessage(confirmation(action.context))
    },
  })
  store.processMessage(form)
  return store
}

/** A form an agent sent, and its answer once the form is sent back. */
export function A2uiBookingDemo() {
  const [store] = useState(createBooking)
  return (
    <View className="w-full max-w-md">
      <A2uiSurface store={store} surfaceId="booking" />
    </View>
  )
}

const report: AgentToRendererMessage = {
  version: '1.0',
  createSurface: {
    surfaceId: 'report',
    catalogId: HOZO_A2UI_CHARTS_CATALOG_ID,
    components: [
      { id: 'root', component: 'Card', children: ['body'] },
      { id: 'body', component: 'Stack', children: ['title', 'summary', 'orders', 'share'] },
      { id: 'title', component: 'Text', variant: 'heading', text: 'Orders this spring' },
      {
        id: 'summary',
        component: 'Text',
        tone: 'subtle',
        text: 'Online passed the shop in March.',
      },
      {
        id: 'orders',
        component: 'BarChart',
        title: 'Orders by month',
        rows: { '@path': '/months' },
        x: { key: 'month', label: 'Month' },
        series: [
          { key: 'online', label: 'Online' },
          { key: 'shop', label: 'Shop' },
        ],
      },
      {
        id: 'share',
        component: 'PieChart',
        variant: 'donut',
        title: 'Orders by channel',
        rows: { '@path': '/channels' },
        category: { key: 'channel', label: 'Channel' },
        value: { key: 'orders', label: 'Orders' },
      },
    ],
    dataModel: {
      months: [
        { month: 'Feb', online: 48, shop: 61 },
        { month: 'Mar', online: 72, shop: 58 },
        { month: 'Apr', online: 95, shop: 63 },
      ],
      channels: [
        { channel: 'Online', orders: 215 },
        { channel: 'Shop', orders: 182 },
      ],
    },
  },
}

function createReport() {
  const store = createA2uiStore({ catalogs: [hozoChartsCatalog] })
  store.processMessage(report)
  return store
}

/** Charts from the catalog that adds them, over data the agent sent. */
export function A2uiReportDemo() {
  const [store] = useState(createReport)
  return (
    <View className="w-full max-w-md">
      <A2uiSurface store={store} surfaceId="report" />
    </View>
  )
}
