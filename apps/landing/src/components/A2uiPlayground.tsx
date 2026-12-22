import {
  A2uiSurface,
  type AgentToRendererMessage,
  consumeA2uiStream,
  createA2uiStore,
  type RendererToAgentActionMessage,
  type RendererToAgentErrorMessage,
} from '@hozo/a2ui'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { hozoChartsCatalog } from '@hozo/a2ui/charts'
import { hozoChartsSchemaCatalog } from '@hozo/a2ui/charts/schemas'
import {
  exportCatalogJsonSchema,
  HOZO_A2UI_CATALOG_ID,
  hozoUiSchemaCatalog,
} from '@hozo/a2ui/schemas'
import { Text, View } from '@hozo/core'
import { Badge, Button } from '@hozo/ui'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

const SURFACE_ID = 'playground'

type PresetId =
  | 'approval'
  | 'form'
  | 'rich-controls'
  | 'status-table'
  | 'streaming'
  | 'markdown'
  | 'charts'
  | 'security'
type InspectorTab = 'messages' | 'events' | 'schema'
type StreamFormat = 'jsonl' | 'sse'

interface Preset {
  readonly id: PresetId
  readonly label: string
  readonly summary: string
  readonly messages: readonly AgentToRendererMessage[]
}

const STREAMING_MESSAGES: readonly AgentToRendererMessage[] = [
  {
    version: '1.0',
    createSurface: {
      surfaceId: SURFACE_ID,
      catalogId: HOZO_A2UI_CATALOG_ID,
      sendDataModel: true,
      components: [
        { id: 'root', component: 'Card', children: ['stream_stack'] },
        {
          id: 'stream_stack',
          component: 'Stack',
          gap: 'normal',
          children: ['stream_header', 'stream_status'],
        },
        {
          id: 'stream_header',
          component: 'Stack',
          direction: 'row',
          gap: 'tight',
          align: 'center',
          children: ['stream_title', 'stream_badge'],
        },
        {
          id: 'stream_title',
          component: 'Text',
          text: 'Live Deployment Stream',
          variant: 'heading',
        },
        {
          id: 'stream_badge',
          component: 'Badge',
          text: { '@path': '/stream/stage' },
          tone: 'neutral',
        },
        {
          id: 'stream_status',
          component: 'Text',
          text: { '@path': '/stream/status' },
          tone: 'subtle',
        },
      ],
      dataModel: {
        stream: {
          buildId: '2026.12',
          stage: 'Streaming',
          status: 'Opening agent transport and hydrating surface...',
          notice: 'Verifying Web and React Native bundles...',
        },
        checks: [],
      },
    },
  },
  {
    version: '1.0',
    updateComponents: {
      surfaceId: SURFACE_ID,
      components: [
        {
          id: 'stream_stack',
          component: 'Stack',
          gap: 'normal',
          children: ['stream_header', 'stream_status', 'stream_alert', 'stream_checks'],
        },
        {
          id: 'stream_alert',
          component: 'Alert',
          text: { '@path': '/stream/notice' },
          tone: 'neutral',
          live: 'polite',
        },
        {
          id: 'stream_checks',
          component: 'Stack',
          gap: 'tight',
          children: { componentId: 'stream_check_row', path: '/checks' },
        },
        {
          id: 'stream_check_row',
          component: 'Text',
          text: { '@path': 'label' },
          variant: 'caption',
          tone: 'accent',
        },
      ],
    },
  },
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/checks',
      value: [
        { label: 'web-bundle: passed' },
        { label: 'native-metro: passed' },
        { label: 'a2ui-schemas: 23 strict components' },
      ],
    },
  },
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/stream',
      value: {
        buildId: '2026.12',
        stage: 'Ready',
        status: 'Stream completed via consumeA2uiStream.',
        notice: 'All checks passed. Build 2026.12 is ready to promote.',
      },
    },
  },
  {
    version: '1.0',
    updateComponents: {
      surfaceId: SURFACE_ID,
      components: [
        {
          id: 'stream_badge',
          component: 'Badge',
          text: { '@path': '/stream/stage' },
          tone: 'accent',
        },
        {
          id: 'stream_stack',
          component: 'Stack',
          gap: 'normal',
          children: [
            'stream_header',
            'stream_status',
            'stream_alert',
            'stream_checks',
            'promote_btn',
          ],
        },
        {
          id: 'promote_btn',
          component: 'Button',
          label: 'Promote streamed build',
          tone: 'accent',
          size: 'sm',
          action: {
            event: {
              name: 'promote_build',
              context: { buildId: { '@path': '/stream/buildId' } },
            },
          },
        },
      ],
    },
  },
]

function serializeWireStream(
  messages: readonly AgentToRendererMessage[],
  format: StreamFormat,
): string {
  if (format === 'sse') {
    return `${messages.map((msg) => `event: a2ui\ndata: ${JSON.stringify(msg)}\n`).join('\n')}\ndata: [DONE]\n\n`
  }
  return `${messages.map((msg) => JSON.stringify(msg)).join('\n')}\n`
}

async function* chunkWirePayload(
  wire: string,
  chunkSize: number,
  delayMs: number,
  signal: AbortSignal,
): AsyncGenerator<string> {
  for (let offset = 0; offset < wire.length; offset += chunkSize) {
    if (signal.aborted) return
    yield wire.slice(offset, offset + chunkSize)
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, delayMs)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          resolve()
        },
        { once: true },
      )
    })
  }
}

const quarter = { key: 'quarter', label: 'Quarter' }
const orders = { key: 'orders', label: 'Orders' }
const chartRows = { '@path': '/quarters' }

const PRESETS: readonly Preset[] = [
  {
    id: 'approval',
    label: 'Approval gate',
    summary:
      'A2UI v1.0 surface with template lists, live updateDataModel, and sendDataModel actions.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Card', children: ['layout'] },
            {
              id: 'layout',
              component: 'Stack',
              direction: 'column',
              gap: 'normal',
              children: ['header', 'summary', 'alert', 'divider', 'checks', 'actions'],
            },
            {
              id: 'header',
              component: 'Stack',
              direction: 'row',
              gap: 'tight',
              align: 'center',
              children: ['title', 'status_badge'],
            },
            {
              id: 'title',
              component: 'Text',
              text: { '@path': '/release/title' },
              variant: 'heading',
            },
            {
              id: 'status_badge',
              component: 'Badge',
              text: { '@path': '/release/stage' },
              tone: 'accent',
            },
            {
              id: 'summary',
              component: 'Text',
              text: { '@path': '/release/summary' },
              tone: 'subtle',
            },
            {
              id: 'alert',
              component: 'Alert',
              text: { '@path': '/release/notice' },
              tone: 'danger',
              live: 'polite',
            },
            { id: 'divider', component: 'Separator', orientation: 'horizontal' },
            {
              id: 'checks',
              component: 'Stack',
              direction: 'column',
              gap: 'tight',
              children: { componentId: 'check_row', path: '/checks' },
            },
            {
              id: 'check_row',
              component: 'Text',
              text: { '@path': 'label' },
              variant: 'caption',
              tone: 'accent',
            },
            {
              id: 'actions',
              component: 'Stack',
              direction: 'row',
              gap: 'tight',
              children: ['approve_btn', 'rollback_btn'],
            },
            {
              id: 'approve_btn',
              component: 'Button',
              label: 'Approve release',
              tone: 'accent',
              size: 'sm',
              disabled: { '@path': '/release/blocked' },
              action: {
                event: {
                  name: 'approve_release',
                  context: {
                    version: { '@path': '/release/version' },
                    environment: 'production',
                  },
                },
              },
            },
            {
              id: 'rollback_btn',
              component: 'Button',
              label: 'Rollback',
              tone: 'danger',
              size: 'sm',
              action: {
                event: {
                  name: 'rollback_release',
                  context: { version: { '@path': '/release/version' } },
                },
              },
            },
          ],
          dataModel: {
            release: {
              version: '0.7.0',
              stage: 'Staging',
              title: 'Release 0.7.0 Gate',
              summary: 'Waiting for browser verification before promoting to production.',
              notice: 'Approval is locked until all checks turn green.',
              blocked: true,
            },
            checks: [{ label: 'lint: passed' }, { label: 'rust-tests: passed' }],
          },
        },
      },
    ],
  },
  {
    id: 'form',
    label: 'Form + checks',
    summary:
      'Client-side checks (email, required) and Switch/RadioGroup write locally and validate with zero round-trips.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Card', children: ['form_stack'] },
            {
              id: 'form_stack',
              component: 'Stack',
              gap: 'normal',
              children: ['heading', 'email', 'canary', 'region', 'submit'],
            },
            {
              id: 'heading',
              component: 'Text',
              text: 'Deployment Settings',
              variant: 'heading',
            },
            {
              id: 'email',
              component: 'TextField',
              label: 'Owner email',
              description: 'Notified if the rollout pauses.',
              value: { '@path': '/form/email' },
              '@checks': [
                {
                  condition: { '@call': 'email', args: { value: { '@path': '/form/email' } } },
                  message: 'Enter a valid email address.',
                },
              ],
            },
            {
              id: 'canary',
              component: 'Switch',
              label: 'Roll out to 10% canary first',
              value: { '@path': '/form/canary' },
            },
            {
              id: 'region',
              component: 'RadioGroup',
              label: 'Target cluster',
              description: 'Choose the first region to receive the build.',
              value: { '@path': '/form/region' },
              options: [
                { label: 'US East', value: 'us-east' },
                { label: 'Tokyo', value: 'ap-northeast' },
              ],
              '@checks': [
                {
                  condition: { '@call': 'required', args: { value: { '@path': '/form/region' } } },
                  message: 'Pick a target cluster.',
                },
              ],
            },
            {
              id: 'submit',
              component: 'Button',
              label: 'Save settings',
              tone: 'accent',
              size: 'sm',
              disabled: {
                '@call': 'not',
                args: {
                  value: {
                    '@call': 'and',
                    args: {
                      values: [
                        { '@call': 'email', args: { value: { '@path': '/form/email' } } },
                        { '@call': 'required', args: { value: { '@path': '/form/region' } } },
                      ],
                    },
                  },
                },
              },
              action: {
                event: {
                  name: 'save_settings',
                  context: {
                    email: { '@path': '/form/email' },
                    canary: { '@path': '/form/canary' },
                    region: { '@path': '/form/region' },
                  },
                },
              },
            },
          ],
          dataModel: {
            form: { email: 'not-an-email', canary: true, region: '' },
          },
        },
      },
    ],
  },
  {
    id: 'rich-controls',
    label: 'Rich controls + Modal',
    summary:
      'Stage 2 semantic controls: TextArea, Select, MultiSelect, Slider, DateTimeInput, Accordion, and Modal.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Card', children: ['rich_stack'] },
            {
              id: 'rich_stack',
              component: 'Stack',
              gap: 'normal',
              children: [
                'rich_heading',
                'notes',
                'region_select',
                'channels',
                'canary_slider',
                'window_date',
                'window_time',
                'policy_acc',
                'confirm_modal',
              ],
            },
            {
              id: 'rich_heading',
              component: 'Text',
              text: 'Maintenance Window',
              variant: 'heading',
            },
            {
              id: 'notes',
              component: 'TextArea',
              label: 'Change summary',
              minRows: 2,
              value: { '@path': '/window/summary' },
              '@checks': [
                {
                  condition: {
                    '@call': 'length',
                    args: { value: { '@path': '/window/summary' }, min: 5 },
                  },
                  message: 'Describe the change in at least 5 characters.',
                },
              ],
            },
            {
              id: 'region_select',
              component: 'Select',
              label: 'Region',
              placeholder: 'Select a region',
              value: { '@path': '/window/region' },
              options: [
                { label: 'US East', value: 'us-east' },
                { label: 'US West', value: 'us-west' },
                { label: 'EU Central', value: 'eu-central' },
                { label: 'Tokyo (ap-northeast)', value: 'ap-northeast' },
                { label: 'Singapore (ap-southeast)', value: 'ap-southeast' },
              ],
              '@checks': [
                {
                  condition: {
                    '@call': 'required',
                    args: { value: { '@path': '/window/region' } },
                  },
                  message: 'Choose a target region.',
                },
              ],
            },
            {
              id: 'channels',
              component: 'MultiSelect',
              label: 'Notify channels',
              value: { '@path': '/window/channels' },
              options: [
                { label: 'Slack', value: 'slack' },
                { label: 'PagerDuty', value: 'pagerduty' },
                { label: 'Statuspage', value: 'statuspage' },
              ],
            },
            {
              id: 'canary_slider',
              component: 'Slider',
              label: 'Canary rollout (%)',
              value: { '@path': '/window/canary' },
              min: 0,
              max: 100,
              step: 5,
            },
            {
              id: 'window_date',
              component: 'DateTimeInput',
              label: 'Date',
              mode: 'date',
              value: { '@path': '/window/date' },
            },
            {
              id: 'window_time',
              component: 'DateTimeInput',
              label: 'Start time',
              mode: 'time',
              value: { '@path': '/window/time' },
            },
            {
              id: 'policy_acc',
              component: 'Accordion',
              items: [
                { id: 'rollback', title: 'Rollback policy', child: 'rollback_copy' },
                { id: 'audit', title: 'Audit trail', child: 'audit_copy' },
              ],
            },
            {
              id: 'rollback_copy',
              component: 'Text',
              tone: 'subtle',
              text: 'Auto-rollback triggers if 5xx error rate exceeds 1% for 2 minutes.',
            },
            {
              id: 'audit_copy',
              component: 'Text',
              tone: 'subtle',
              text: 'Every confirmation emits a typed A2UI action with dataModel snapshot.',
            },
            {
              id: 'confirm_modal',
              component: 'Modal',
              title: 'Confirm maintenance window',
              triggerLabel: 'Review & schedule',
              triggerTone: 'accent',
              triggerSize: 'sm',
              closeLabel: 'Dismiss',
              open: { '@path': '/modalOpen' },
              content: 'modal_body',
            },
            {
              id: 'modal_body',
              component: 'Stack',
              gap: 'normal',
              children: ['modal_summary', 'confirm_schedule_btn'],
            },
            {
              id: 'modal_summary',
              component: 'Text',
              text: {
                '@call': 'formatString',
                args: {
                  template: 'Region {region} ({canary}% canary) on {date} at {time}.',
                  values: {
                    region: { '@path': '/window/region' },
                    canary: { '@path': '/window/canary' },
                    date: { '@path': '/window/date' },
                    time: { '@path': '/window/time' },
                  },
                },
              },
            },
            {
              id: 'confirm_schedule_btn',
              component: 'Button',
              label: 'Confirm schedule',
              tone: 'accent',
              size: 'sm',
              action: {
                event: {
                  name: 'schedule_maintenance',
                  context: {
                    summary: { '@path': '/window/summary' },
                    region: { '@path': '/window/region' },
                    channels: { '@path': '/window/channels' },
                    canary: { '@path': '/window/canary' },
                    date: { '@path': '/window/date' },
                    time: { '@path': '/window/time' },
                  },
                },
              },
            },
          ],
          dataModel: {
            window: {
              summary: 'Upgrade edge TLS certificates',
              region: 'ap-northeast',
              channels: ['slack'],
              canary: 20,
              date: '2026-12-15',
              time: '09:30',
            },
            modalOpen: false,
          },
        },
      },
    ],
  },
  {
    id: 'streaming',
    label: 'Streaming (JSONL / SSE)',
    summary:
      'Runs real consumeA2uiStream chunk-by-chunk across mid-line splits in JSONL or SSE wire format.',
    messages: STREAMING_MESSAGES,
  },
  {
    id: 'markdown',
    label: 'Markdown + Tabs',
    summary:
      'Safe Markdown rendering in Text, numeric overflow Badge, Separator, and Tabs with formatString.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          components: [
            { id: 'root', component: 'Card', children: ['stack'] },
            {
              id: 'stack',
              component: 'Stack',
              gap: 'normal',
              children: ['bar', 'sep', 'tabs'],
            },
            {
              id: 'bar',
              component: 'Stack',
              direction: 'row',
              gap: 'tight',
              align: 'center',
              children: ['title', 'events_badge'],
            },
            { id: 'title', component: 'Text', text: 'Agent Summary', variant: 'subheading' },
            {
              id: 'events_badge',
              component: 'Badge',
              count: 128,
              max: 99,
              tone: 'danger',
              '@accessibility': { label: '128 audit events' },
            },
            { id: 'sep', component: 'Separator', orientation: 'horizontal' },
            {
              id: 'tabs',
              component: 'Tabs',
              '@accessibility': { label: 'Summary tabs' },
              tabs: [
                { label: 'Summary', child: 'md_body' },
                { label: 'Details', child: 'detail_body' },
              ],
            },
            {
              id: 'md_body',
              component: 'Text',
              text: '**Ready** after checking `packages/a2ui`:\n\n- Zero DOM globals\n- Strict Zod 4 schemas\n- Same catalog on Web and Native',
            },
            {
              id: 'detail_body',
              component: 'Text',
              tone: 'subtle',
              text: {
                '@call': 'formatString',
                args: {
                  template: 'Catalog {catalog} verified on {targets}.',
                  values: {
                    catalog: { '@path': '/meta/catalog' },
                    targets: { '@path': '/meta/targets' },
                  },
                },
              },
            },
          ],
          dataModel: {
            meta: {
              catalog: HOZO_A2UI_CATALOG_ID,
              targets: 'Web and React Native',
            },
          },
        },
      },
    ],
  },
  {
    id: 'charts',
    label: 'Charts',
    summary:
      'Switch to Values for exact counts. Use the arrow keys on a chart, or edit /quarters in Messages JSON and apply it.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: hozoChartsCatalog.id,
          components: [
            {
              id: 'root',
              component: 'Stack',
              gap: 'loose',
              children: ['counts', 'shares'],
            },
            {
              id: 'counts',
              component: 'Tabs',
              '@accessibility': { label: 'Order counts' },
              tabs: [
                { label: 'Bar', child: 'bar' },
                { label: 'Line', child: 'line' },
                { label: 'Values', child: 'values' },
              ],
            },
            {
              id: 'values',
              component: 'Stack',
              children: ['values-title', 'order-list'],
            },
            {
              id: 'values-title',
              component: 'Text',
              text: 'Orders by quarter',
              variant: 'subheading',
            },
            {
              id: 'order-list',
              component: 'Stack',
              gap: 'tight',
              children: { componentId: 'order-row', path: '/quarters' },
            },
            {
              id: 'order-row',
              component: 'Stack',
              direction: 'row',
              align: 'center',
              children: ['period', 'count'],
            },
            { id: 'period', component: 'Text', text: { '@path': 'quarter' }, tone: 'subtle' },
            { id: 'count', component: 'Text', text: { '@path': 'orders' } },
            {
              id: 'shares',
              component: 'Tabs',
              '@accessibility': { label: 'Order shares' },
              tabs: [
                { label: 'Pie', child: 'pie' },
                { label: 'Donut', child: 'donut' },
              ],
            },
            {
              id: 'bar',
              component: 'BarChart',
              title: 'Orders by quarter',
              rows: chartRows,
              x: quarter,
              series: [orders],
            },
            {
              id: 'line',
              component: 'LineChart',
              title: 'Order trend',
              rows: chartRows,
              x: quarter,
              series: [orders],
            },
            {
              id: 'pie',
              component: 'PieChart',
              title: 'Share of annual orders',
              rows: chartRows,
              category: quarter,
              value: orders,
            },
            {
              id: 'donut',
              component: 'PieChart',
              variant: 'donut',
              title: 'Share of annual orders',
              rows: chartRows,
              category: quarter,
              value: orders,
            },
          ],
          dataModel: {
            quarters: [
              { quarter: 'Q1', orders: 120 },
              { quarter: 'Q2', orders: 180 },
              { quarter: 'Q3', orders: 90 },
              { quarter: 'Q4', orders: 210 },
            ],
          },
        },
      },
    ],
  },
  {
    id: 'status-table',
    label: 'Status + Table',
    summary:
      'Accessible Table, Progress bar, Spinner, and NumberInput spinbutton bound to one surface data model.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Card', children: ['status_stack'] },
            {
              id: 'status_stack',
              component: 'Stack',
              gap: 'normal',
              children: ['status_header', 'rollout_bar', 'replica_count', 'cluster_table'],
            },
            {
              id: 'status_header',
              component: 'Stack',
              direction: 'row',
              gap: 'tight',
              align: 'center',
              children: ['status_spinner', 'status_title'],
            },
            { id: 'status_spinner', component: 'Spinner', size: 'sm', decorative: true },
            {
              id: 'status_title',
              component: 'Text',
              text: 'Cluster Rollout Status',
              variant: 'heading',
            },
            {
              id: 'rollout_bar',
              component: 'Progress',
              label: 'Rollout completion',
              value: { '@path': '/rollout/percent' },
              max: 100,
            },
            {
              id: 'replica_count',
              component: 'NumberInput',
              label: 'Target replicas',
              value: { '@path': '/rollout/replicas' },
              min: 1,
              max: 12,
              step: 1,
              description: 'Use +/- or arrow keys to adjust replicas.',
            },
            {
              id: 'cluster_table',
              component: 'Table',
              caption: 'Regional rollout health',
              columns: [
                { key: 'region', label: 'Region' },
                { key: 'status', label: 'Status' },
                { key: 'latencyMs', label: 'p95 (ms)', align: 'end' },
              ],
              rows: { '@path': '/regions' },
            },
          ],
          dataModel: {
            rollout: { percent: 72, replicas: 3 },
            regions: [
              { region: 'us-east', status: 'Healthy', latencyMs: 38 },
              { region: 'eu-central', status: 'Rolling', latencyMs: 51 },
              { region: 'ap-northeast', status: 'Healthy', latencyMs: 44 },
            ],
          },
        },
      },
    ],
  },
  {
    id: 'security',
    label: 'Security boundary',
    summary:
      'Strict schemas omit className and style: rogue payloads fail with VALIDATION_FAILED without touching the UI.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          components: [
            { id: 'root', component: 'Card', children: ['box'] },
            {
              id: 'box',
              component: 'Stack',
              gap: 'normal',
              children: ['heading', 'notice', 'safe_btn'],
            },
            { id: 'heading', component: 'Text', text: 'Protected Surface', variant: 'heading' },
            {
              id: 'notice',
              component: 'Alert',
              tone: 'neutral',
              text: 'Press "Inject rogue className" below to send an unapproved Tailwind class to this surface.',
            },
            {
              id: 'safe_btn',
              component: 'Button',
              label: 'Approved semantic action',
              tone: 'accent',
              size: 'sm',
              action: { event: { name: 'approved_click' } },
            },
          ],
        },
      },
    ],
  },
]

const APPROVAL_UNBLOCK_UPDATES: readonly AgentToRendererMessage[] = [
  {
    version: '1.0',
    updateDataModel: { surfaceId: SURFACE_ID, path: '/release/blocked', value: false },
  },
  {
    version: '1.0',
    updateDataModel: { surfaceId: SURFACE_ID, path: '/release/stage', value: 'Ready' },
  },
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/release/notice',
      value: 'All checks passed. Release 0.7.0 is unlocked for approval.',
    },
  },
  {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/checks',
      value: [
        { label: 'lint: passed' },
        { label: 'rust-tests: passed' },
        { label: 'browser-audit: passed' },
      ],
    },
  },
]

const ROGUE_CLASSNAME_MESSAGE = {
  version: '1.0',
  updateComponents: {
    surfaceId: SURFACE_ID,
    components: [
      {
        id: 'rogue_btn',
        component: 'Button',
        label: 'Escape design system',
        className: 'bg-[#ff0044] p-20',
      },
    ],
  },
}

type LogEntry =
  | { readonly kind: 'action'; readonly payload: RendererToAgentActionMessage }
  | { readonly kind: 'error'; readonly payload: RendererToAgentErrorMessage }

export function A2uiPlayground() {
  const [presetId, setPresetId] = useState<PresetId>('approval')
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('messages')
  const [streamFormat, setStreamFormat] = useState<StreamFormat>('jsonl')
  const [streamStatus, setStreamStatus] = useState<string | null>(null)
  const [jsonText, setJsonText] = useState(() => JSON.stringify(PRESETS[0]!.messages, null, 2))
  const [parseError, setParseError] = useState<string | null>(null)
  const [logs, setLogs] = useState<readonly LogEntry[]>([])
  const streamAbortRef = useRef<AbortController | null>(null)

  const [store] = useState(() => {
    const instance = createA2uiStore({
      catalogs: [hozoUiCatalog, hozoChartsCatalog],
      onAction: (payload) => {
        setLogs((prev) => [{ kind: 'action' as const, payload }, ...prev].slice(0, 20))
      },
      onError: (payload) => {
        setLogs((prev) => [{ kind: 'error' as const, payload }, ...prev].slice(0, 20))
      },
    })
    instance.processMessages(PRESETS[0]!.messages)
    return instance
  })

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort()
    }
  }, [])

  // Applying edited JSON can switch catalogs without switching presets.
  const catalogId = useSyncExternalStore(
    store.subscribe,
    () => store.getSurface(SURFACE_ID)?.catalogId,
    () => HOZO_A2UI_CATALOG_ID,
  )
  const catalog = catalogId === hozoChartsCatalog.id ? hozoChartsSchemaCatalog : hozoUiSchemaCatalog
  const schemaText = useMemo(
    () => JSON.stringify(exportCatalogJsonSchema(catalog), null, 2),
    [catalog],
  )

  const activePreset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!

  const cancelActiveStream = useCallback(() => {
    streamAbortRef.current?.abort()
    streamAbortRef.current = null
  }, [])

  const resetSurface = useCallback(() => {
    if (store.getSurface(SURFACE_ID)) {
      store.processMessage({ version: '1.0', deleteSurface: { surfaceId: SURFACE_ID } })
    }
  }, [store])

  const loadMessages = (messages: readonly unknown[]) => {
    cancelActiveStream()
    setStreamStatus(null)
    setParseError(null)
    resetSurface()
    const errors = store.processMessages(messages)
    if (errors.length > 0) {
      setParseError(`${errors[0]!.error.code}: ${errors[0]!.error.message}`)
      setInspectorTab('events')
    }
  }

  const playStream = useCallback(
    (wire: string, format: StreamFormat) => {
      cancelActiveStream()
      const controller = new AbortController()
      streamAbortRef.current = controller
      setParseError(null)
      setStreamStatus(`Streaming (${format.toUpperCase()})...`)
      resetSurface()

      const chunkSize = Math.max(128, Math.ceil(wire.length / 8))
      void consumeA2uiStream(store, chunkWirePayload(wire, chunkSize, 45, controller.signal), {
        format,
        signal: controller.signal,
      }).then((summary) => {
        if (controller.signal.aborted) return
        if (summary.parseErrors.length > 0) {
          setParseError(`STREAM_PARSE_ERROR: ${summary.parseErrors[0]!.message}`)
        } else if (summary.protocolErrors.length > 0) {
          const first = summary.protocolErrors[0]!
          setParseError(`${first.error.code}: ${first.error.message}`)
          setInspectorTab('events')
        }
        setStreamStatus(`Streamed ${summary.messagesProcessed} messages (${format.toUpperCase()})`)
      })
    },
    [cancelActiveStream, resetSurface, store],
  )

  const selectPreset = (preset: Preset) => {
    setPresetId(preset.id)
    setLogs([])
    if (preset.id === 'streaming') {
      const wire = serializeWireStream(STREAMING_MESSAGES, streamFormat)
      setJsonText(wire)
      playStream(wire, streamFormat)
      return
    }
    setJsonText(JSON.stringify(preset.messages, null, 2))
    loadMessages(preset.messages)
  }

  const switchStreamFormat = (nextFormat: StreamFormat) => {
    setStreamFormat(nextFormat)
    const wire = serializeWireStream(STREAMING_MESSAGES, nextFormat)
    setJsonText(wire)
    setLogs([])
    playStream(wire, nextFormat)
  }

  const applyEditorInput = () => {
    if (presetId === 'streaming') {
      playStream(jsonText, streamFormat)
      return
    }
    try {
      const parsed: unknown = JSON.parse(jsonText)
      const list = Array.isArray(parsed) ? parsed : [parsed]
      loadMessages(list)
    } catch (error) {
      setParseError(error instanceof Error ? error.message : 'Invalid JSON')
    }
  }

  const sendUnblock = () => {
    setParseError(null)
    store.processMessages(APPROVAL_UNBLOCK_UPDATES)
  }

  const sendRogueClassName = () => {
    const errors = store.processMessage(ROGUE_CLASSNAME_MESSAGE)
    if (errors.length > 0) {
      setParseError(`${errors[0]!.error.code}: ${errors[0]!.error.message}`)
      setInspectorTab('events')
    }
  }

  return (
    <View
      data-a2ui-playground=""
      className="flex min-w-0 max-w-full flex-col gap-4 rounded-hozo-surface border border-hozo-border bg-hozo-surface p-5 text-hozo-text"
    >
      <View className="flex min-w-0 flex-col gap-2">
        <View className="flex min-w-0 flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-xs font-semibold uppercase tracking-wide text-hozo-text-muted">
            Presets
          </Text>
          <Badge tone="neutral">{catalog.id}</Badge>
        </View>
        <View className="flex min-w-0 flex-row flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              tone={preset.id === presetId ? 'accent' : 'neutral'}
              size="sm"
              onPress={() => selectPreset(preset)}
            >
              {preset.label}
            </Button>
          ))}
        </View>
      </View>

      <Text className="text-sm text-hozo-text-muted">{activePreset.summary}</Text>

      {/* Starlight's article column is 45rem wide; two side-by-side panes leave
          the inner surface card ~240px wide, crowding titles, badges, and action
          bars. Stack the live surface above the inspector so both have room. */}
      <View className="grid min-w-0 grid-cols-1 gap-4">
        <View className="flex min-w-0 flex-col gap-3 rounded-hozo-surface border border-hozo-border bg-hozo-surface-sunken p-4">
          <View className="flex min-w-0 flex-row flex-wrap items-center justify-between gap-2">
            <View className="flex min-w-0 max-w-full shrink flex-row flex-wrap items-center gap-2">
              <Text className="text-xs font-semibold uppercase tracking-wide text-hozo-text-muted">
                Live A2UI Surface
              </Text>
              {streamStatus ? (
                <View data-a2ui-stream-status="">
                  <Badge tone="accent">{streamStatus}</Badge>
                </View>
              ) : null}
            </View>
            <View className="flex min-w-0 max-w-full shrink flex-row flex-wrap gap-2">
              {presetId === 'approval' ? (
                <Button tone="neutral" size="sm" onPress={sendUnblock}>
                  Simulate agent update
                </Button>
              ) : null}
              {presetId === 'streaming' ? (
                <>
                  <Button
                    tone={streamFormat === 'jsonl' ? 'accent' : 'neutral'}
                    size="sm"
                    onPress={() => switchStreamFormat('jsonl')}
                  >
                    JSONL
                  </Button>
                  <Button
                    tone={streamFormat === 'sse' ? 'accent' : 'neutral'}
                    size="sm"
                    onPress={() => switchStreamFormat('sse')}
                  >
                    SSE
                  </Button>
                  <Button
                    tone="neutral"
                    size="sm"
                    onPress={() => playStream(jsonText, streamFormat)}
                  >
                    Replay stream
                  </Button>
                </>
              ) : null}
              {presetId === 'security' ? (
                <Button tone="danger" size="sm" onPress={sendRogueClassName}>
                  Inject rogue className
                </Button>
              ) : null}
              <Button tone="quiet" size="sm" onPress={() => selectPreset(activePreset)}>
                Reset
              </Button>
            </View>
          </View>

          <View data-a2ui-stage="">
            <A2uiSurface store={store} surfaceId={SURFACE_ID} />
          </View>

          {parseError ? (
            <View
              role="alert"
              data-a2ui-error=""
              className="rounded-hozo-control border border-hozo-danger bg-hozo-danger-subtle px-3 py-2"
            >
              <Text className="text-sm font-medium text-hozo-danger-text">{parseError}</Text>
            </View>
          ) : null}
        </View>

        <View className="flex min-w-0 flex-col gap-3 rounded-hozo-surface border border-hozo-border bg-hozo-surface-sunken p-4">
          <View className="flex min-w-0 flex-row flex-wrap items-center justify-between gap-2">
            <View className="flex min-w-0 max-w-full shrink flex-row flex-wrap gap-2">
              <Button
                tone={inspectorTab === 'messages' ? 'accent' : 'quiet'}
                size="sm"
                onPress={() => setInspectorTab('messages')}
              >
                {presetId === 'streaming' ? 'Wire Stream' : 'Messages JSON'}
              </Button>
              <Button
                tone={inspectorTab === 'events' ? 'accent' : 'quiet'}
                size="sm"
                onPress={() => setInspectorTab('events')}
              >
                {`Events (${logs.length})`}
              </Button>
              <Button
                tone={inspectorTab === 'schema' ? 'accent' : 'quiet'}
                size="sm"
                onPress={() => setInspectorTab('schema')}
              >
                Catalog Schema
              </Button>
            </View>
            {inspectorTab === 'messages' ? (
              <Button tone="accent" size="sm" onPress={applyEditorInput}>
                {presetId === 'streaming' ? 'Apply stream' : 'Apply JSON'}
              </Button>
            ) : inspectorTab === 'events' && logs.length > 0 ? (
              <Button tone="quiet" size="sm" onPress={() => setLogs([])}>
                Clear log
              </Button>
            ) : null}
          </View>

          {inspectorTab === 'messages' ? (
            <textarea
              aria-label="A2UI messages JSON"
              value={jsonText}
              onChange={(event) => setJsonText(event.target.value)}
              spellCheck={false}
              className="min-h-72 w-full rounded-hozo-control border border-hozo-border bg-hozo-surface p-3 font-mono text-xs text-hozo-text"
            />
          ) : inspectorTab === 'events' ? (
            <View data-a2ui-events="" className="flex flex-col gap-2">
              {logs.length === 0 ? (
                <Text className="text-sm text-hozo-text-muted">
                  Interact with the live surface or inject an invalid payload to inspect
                  renderer-to-agent messages.
                </Text>
              ) : (
                logs.map((entry, index) => (
                  <pre
                    // biome-ignore lint/suspicious/noArrayIndexKey: newest-first ephemeral log
                    key={`${entry.kind}-${index}`}
                    className="m-0 max-h-60 overflow-auto rounded-hozo-control border border-hozo-border bg-hozo-surface p-3 font-mono text-xs text-hozo-text"
                  >
                    {JSON.stringify(entry.payload, null, 2)}
                  </pre>
                ))
              )}
            </View>
          ) : (
            <pre
              data-a2ui-schema=""
              className="m-0 max-h-80 overflow-auto rounded-hozo-control border border-hozo-border bg-hozo-surface p-3 font-mono text-xs text-hozo-text"
            >
              {schemaText}
            </pre>
          )}
        </View>
      </View>
    </View>
  )
}
