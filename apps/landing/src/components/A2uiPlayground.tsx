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
import type { Locale } from '../lib/locale.ts'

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
        { id: 'root', component: 'Card', child: 'stream_stack' },
        {
          id: 'stream_stack',
          component: 'Column',
          children: ['stream_header', 'stream_status'],
        },
        {
          id: 'stream_header',
          component: 'Row',
          align: 'center',
          children: ['stream_title', 'stream_badge'],
        },
        {
          id: 'stream_title',
          component: 'Text',
          text: '## Live Deployment Stream',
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
          variant: 'caption',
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
          component: 'Column',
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
          component: 'Column',
          children: { componentId: 'stream_check_row', path: '/checks' },
        },
        {
          id: 'stream_check_row',
          component: 'Text',
          text: { '@path': 'label' },
          variant: 'caption',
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
        { label: 'a2ui-schemas: 27 strict components' },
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
          component: 'Column',
          children: [
            'stream_header',
            'stream_status',
            'stream_alert',
            'stream_checks',
            'promote_btn',
          ],
        },
        {
          id: 'promote_label',
          component: 'Text',
          text: 'Promote streamed build',
        },
        {
          id: 'promote_btn',
          component: 'Button',
          child: 'promote_label',
          variant: 'primary',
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
      'A2UI v1.0 surface combining Basic layout/buttons with Hozo Alert & Badge, template lists, live updateDataModel, and sendDataModel actions.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Card', child: 'layout' },
            {
              id: 'layout',
              component: 'Column',
              children: ['header', 'summary', 'alert', 'divider', 'checks', 'actions'],
            },
            {
              id: 'header',
              component: 'Row',
              align: 'center',
              children: ['title', 'status_badge'],
            },
            {
              id: 'title',
              component: 'Text',
              text: { '@path': '/release/title' },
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
              variant: 'caption',
            },
            {
              id: 'alert',
              component: 'Alert',
              text: { '@path': '/release/notice' },
              tone: 'danger',
              live: 'polite',
            },
            { id: 'divider', component: 'Divider', axis: 'horizontal' },
            {
              id: 'checks',
              component: 'Column',
              children: { componentId: 'check_row', path: '/checks' },
            },
            {
              id: 'check_row',
              component: 'Text',
              text: { '@path': 'label' },
              variant: 'caption',
            },
            {
              id: 'actions',
              component: 'Row',
              children: ['approve_btn', 'rollback_btn'],
            },
            { id: 'approve_label', component: 'Text', text: 'Approve release' },
            {
              id: 'approve_btn',
              component: 'Button',
              child: 'approve_label',
              variant: 'primary',
              '@checks': [
                {
                  condition: { '@call': 'not', args: { value: { '@path': '/release/blocked' } } },
                  message: 'Approval is locked until checks pass.',
                },
              ],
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
            { id: 'rollback_label', component: 'Text', text: 'Rollback' },
            {
              id: 'rollback_btn',
              component: 'Button',
              child: 'rollback_label',
              variant: 'default',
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
              title: '## Release 0.7.0 Gate',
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
      'Client-side checks (email, length) and Switch/ChoicePicker write locally and validate with zero round-trips.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Card', child: 'form_stack' },
            {
              id: 'form_stack',
              component: 'Column',
              children: ['heading', 'email', 'canary', 'region', 'submit'],
            },
            {
              id: 'heading',
              component: 'Text',
              text: '## Deployment Settings',
            },
            {
              id: 'email',
              component: 'TextField',
              label: 'Owner email',
              '@accessibility': { description: 'Notified if the rollout pauses.' },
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
              component: 'ChoicePicker',
              variant: 'mutuallyExclusive',
              label: 'Target cluster',
              value: { '@path': '/form/region' },
              options: [
                { label: 'US East', value: 'us-east' },
                { label: 'Tokyo', value: 'ap-northeast' },
              ],
              '@checks': [
                {
                  condition: {
                    '@call': 'length',
                    args: { value: { '@path': '/form/region' }, min: 1 },
                  },
                  message: 'Pick a target cluster.',
                },
              ],
            },
            { id: 'submit_label', component: 'Text', text: 'Save settings' },
            {
              id: 'submit',
              component: 'Button',
              child: 'submit_label',
              variant: 'primary',
              '@checks': [
                {
                  condition: {
                    '@call': 'and',
                    args: {
                      values: [
                        { '@call': 'email', args: { value: { '@path': '/form/email' } } },
                        {
                          '@call': 'length',
                          args: { value: { '@path': '/form/region' }, min: 1 },
                        },
                      ],
                    },
                  },
                  message: 'Complete all required fields.',
                },
              ],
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
            form: { email: 'not-an-email', canary: true, region: [] },
          },
        },
      },
    ],
  },
  {
    id: 'rich-controls',
    label: 'Rich controls + Modal',
    summary:
      'Basic controls (TextField longText, ChoicePicker, Slider, DateTimeInput, Modal) alongside Hozo Select and Accordion.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          sendDataModel: true,
          components: [
            { id: 'root', component: 'Card', child: 'rich_stack' },
            {
              id: 'rich_stack',
              component: 'Column',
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
              text: '## Maintenance Window',
            },
            {
              id: 'notes',
              component: 'TextField',
              variant: 'longText',
              label: 'Change summary',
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
              component: 'ChoicePicker',
              variant: 'multipleSelection',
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
              steps: 20,
            },
            {
              id: 'window_date',
              component: 'DateTimeInput',
              label: 'Date',
              enableDate: true,
              value: { '@path': '/window/date' },
            },
            {
              id: 'window_time',
              component: 'DateTimeInput',
              label: 'Start time',
              enableTime: true,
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
              variant: 'caption',
              text: 'Auto-rollback triggers if 5xx error rate exceeds 1% for 2 minutes.',
            },
            {
              id: 'audit_copy',
              component: 'Text',
              variant: 'caption',
              text: 'Every confirmation emits a typed A2UI action with dataModel snapshot.',
            },
            { id: 'modal_trigger_label', component: 'Text', text: 'Review & schedule' },
            {
              id: 'modal_trigger',
              component: 'Button',
              child: 'modal_trigger_label',
              variant: 'primary',
              action: { event: { name: 'review_maintenance' } },
            },
            {
              id: 'confirm_modal',
              component: 'Modal',
              '@accessibility': { label: 'Confirm maintenance window' },
              trigger: 'modal_trigger',
              content: 'modal_body',
            },
            {
              id: 'modal_body',
              component: 'Column',
              children: ['modal_summary', 'confirm_schedule_btn'],
            },
            {
              id: 'modal_summary',
              component: 'Text',
              text: {
                '@call': 'formatString',
                args: {
                  value:
                    // biome-ignore lint/suspicious/noTemplateCurlyInString: A2UI formatString interpolation
                    'Region ${/window/region} (${/window/canary}% canary) on ${/window/date} at ${/window/time}.',
                },
              },
            },
            { id: 'confirm_schedule_label', component: 'Text', text: 'Confirm schedule' },
            {
              id: 'confirm_schedule_btn',
              component: 'Button',
              child: 'confirm_schedule_label',
              variant: 'primary',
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
      'Safe Markdown rendering in Text, Basic Icon & Divider alongside numeric overflow Badge and Tabs with formatString.',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: SURFACE_ID,
          catalogId: HOZO_A2UI_CATALOG_ID,
          components: [
            { id: 'root', component: 'Card', child: 'stack' },
            {
              id: 'stack',
              component: 'Column',
              children: ['bar', 'sep', 'tabs'],
            },
            {
              id: 'bar',
              component: 'Row',
              align: 'center',
              children: ['check_icon', 'title', 'events_badge'],
            },
            { id: 'check_icon', component: 'Icon', name: 'check' },
            { id: 'title', component: 'Text', text: '### Agent Summary' },
            {
              id: 'events_badge',
              component: 'Badge',
              count: 128,
              max: 99,
              tone: 'danger',
              '@accessibility': { label: '128 audit events' },
            },
            { id: 'sep', component: 'Divider', axis: 'horizontal' },
            {
              id: 'tabs',
              component: 'Tabs',
              '@accessibility': { label: 'Summary tabs' },
              tabs: [
                { title: 'Summary', child: 'md_body' },
                { title: 'Details', child: 'detail_body' },
              ],
            },
            {
              id: 'md_body',
              component: 'Text',
              text: '**Ready** after checking `packages/a2ui`:\n\n- Zero DOM globals\n- Strict Zod 4 schemas\n- Unified Basic + Hozo catalog on Web and Native',
            },
            {
              id: 'detail_body',
              component: 'Text',
              variant: 'caption',
              text: {
                '@call': 'formatString',
                args: {
                  // biome-ignore lint/suspicious/noTemplateCurlyInString: A2UI formatString interpolation
                  value: 'Catalog ${/meta/catalog} verified on ${/meta/targets}.',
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
              component: 'Column',
              children: ['counts', 'shares'],
            },
            {
              id: 'counts',
              component: 'Tabs',
              '@accessibility': { label: 'Order counts' },
              tabs: [
                { title: 'Bar', child: 'bar' },
                { title: 'Line', child: 'line' },
                { title: 'Values', child: 'values' },
              ],
            },
            {
              id: 'values',
              component: 'Column',
              children: ['values-title', 'order-list'],
            },
            {
              id: 'values-title',
              component: 'Text',
              text: 'Orders by quarter',
            },
            {
              id: 'order-list',
              component: 'Column',
              children: { componentId: 'order-row', path: '/quarters' },
            },
            {
              id: 'order-row',
              component: 'Row',
              align: 'center',
              children: ['period', 'count'],
            },
            { id: 'period', component: 'Text', text: { '@path': 'quarter' }, variant: 'caption' },
            { id: 'count', component: 'Text', text: { '@path': 'orders' } },
            {
              id: 'shares',
              component: 'Tabs',
              '@accessibility': { label: 'Order shares' },
              tabs: [
                { title: 'Pie', child: 'pie' },
                { title: 'Donut', child: 'donut' },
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
            { id: 'root', component: 'Card', child: 'status_stack' },
            {
              id: 'status_stack',
              component: 'Column',
              children: ['status_header', 'rollout_bar', 'replica_count', 'cluster_table'],
            },
            {
              id: 'status_header',
              component: 'Row',
              align: 'center',
              children: ['status_spinner', 'status_title'],
            },
            { id: 'status_spinner', component: 'Spinner', size: 'sm', decorative: true },
            {
              id: 'status_title',
              component: 'Text',
              text: '## Cluster Rollout Status',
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
            { id: 'root', component: 'Card', child: 'box' },
            {
              id: 'box',
              component: 'Column',
              children: ['heading', 'notice', 'safe_btn'],
            },
            { id: 'heading', component: 'Text', text: '## Protected Surface' },
            {
              id: 'notice',
              component: 'Alert',
              tone: 'neutral',
              text: 'Press "Inject rogue className" below to send an unapproved Tailwind class to this surface.',
            },
            { id: 'safe_btn_label', component: 'Text', text: 'Approved semantic action' },
            {
              id: 'safe_btn',
              component: 'Button',
              child: 'safe_btn_label',
              variant: 'primary',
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
        child: 'safe_btn_label',
        action: { event: { name: 'escape' } },
        className: 'bg-[#ff0044] p-20',
      },
    ],
  },
}

type LogEntry =
  | { readonly kind: 'action'; readonly payload: RendererToAgentActionMessage }
  | { readonly kind: 'error'; readonly payload: RendererToAgentErrorMessage }

const japanesePresets: Record<PresetId, Pick<Preset, 'label' | 'summary'>> = {
  approval: {
    label: '承認フロー',
    summary:
      'Basic のレイアウトやボタンと Hozo の Alert や Badge を組み合わせ、リストのテンプレート、updateDataModel による即時更新、sendDataModel によるデータ送信を試せます。',
  },
  form: {
    label: 'フォームと検証',
    summary:
      'メールアドレスや文字数の検証、Switch と ChoicePicker の値の更新を、サーバーと通信せずに行います。',
  },
  'rich-controls': {
    label: '入力欄とモーダル',
    summary:
      'Basic の TextField（longText）、ChoicePicker、Slider、DateTimeInput、Modal と Hozo の Select、Accordion を組み合わせます。',
  },
  streaming: {
    label: 'ストリーミング（JSONL / SSE）',
    summary: '行の途中で分割した JSONL または SSE のデータを consumeA2uiStream に順次渡します。',
  },
  markdown: {
    label: 'Markdown とタブ',
    summary:
      'Text で安全に Markdown を表示します。Basic の Icon と Divider、上限を超えた数値を示す Badge、formatString を使った Tabs も確認できます。',
  },
  charts: {
    label: 'グラフ',
    summary:
      'Values で正確な件数を確認できます。グラフ上で矢印キーを押すか、「メッセージ JSON」で /quarters を編集して適用してください。',
  },
  'status-table': {
    label: '進捗と表',
    summary:
      'アクセシビリティに配慮した Table、進捗バー、Spinner、NumberInput を同じデータモデルに結び付けます。',
  },
  security: {
    label: 'セキュリティ境界',
    summary:
      'スキーマは className と style を許可しません。不正なデータを送ると VALIDATION_FAILED が返り、画面は変わりません。',
  },
}

export function A2uiPlayground({ locale = 'en' }: { locale?: Locale }) {
  const ja = locale === 'ja'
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
      setStreamStatus(
        ja ? `受信中（${format.toUpperCase()}）` : `Streaming (${format.toUpperCase()})...`,
      )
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
        setStreamStatus(
          ja
            ? `${summary.messagesProcessed} 件のメッセージを受信（${format.toUpperCase()}）`
            : `Streamed ${summary.messagesProcessed} messages (${format.toUpperCase()})`,
        )
      })
    },
    [cancelActiveStream, ja, resetSurface, store],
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
      setParseError(
        error instanceof Error ? error.message : ja ? 'JSON が正しくありません' : 'Invalid JSON',
      )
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
            {ja ? 'プリセット' : 'Presets'}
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
              {ja ? japanesePresets[preset.id].label : preset.label}
            </Button>
          ))}
        </View>
      </View>

      <Text className="text-sm text-hozo-text-muted">
        {ja ? japanesePresets[activePreset.id].summary : activePreset.summary}
      </Text>

      {/* Starlight's article column is 45rem wide; two side-by-side panes leave
          the inner surface card ~240px wide, crowding titles, badges, and action
          bars. Stack the live surface above the inspector so both have room. */}
      <View className="grid min-w-0 grid-cols-1 gap-4">
        <View className="flex min-w-0 flex-col gap-3 rounded-hozo-surface border border-hozo-border bg-hozo-surface-sunken p-4">
          <View className="flex min-w-0 flex-row flex-wrap items-center justify-between gap-2">
            <View className="flex min-w-0 max-w-full shrink flex-row flex-wrap items-center gap-2">
              <Text className="text-xs font-semibold uppercase tracking-wide text-hozo-text-muted">
                {ja ? 'A2UI プレビュー' : 'Live A2UI Surface'}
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
                  {ja ? 'エージェントの更新を再現' : 'Simulate agent update'}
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
                    {ja ? '再生し直す' : 'Replay stream'}
                  </Button>
                </>
              ) : null}
              {presetId === 'security' ? (
                <Button tone="danger" size="sm" onPress={sendRogueClassName}>
                  {ja ? '不正な className を送信' : 'Inject rogue className'}
                </Button>
              ) : null}
              <Button tone="quiet" size="sm" onPress={() => selectPreset(activePreset)}>
                {ja ? 'リセット' : 'Reset'}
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
                {ja
                  ? presetId === 'streaming'
                    ? 'ストリームデータ'
                    : 'メッセージ JSON'
                  : presetId === 'streaming'
                    ? 'Wire Stream'
                    : 'Messages JSON'}
              </Button>
              <Button
                tone={inspectorTab === 'events' ? 'accent' : 'quiet'}
                size="sm"
                onPress={() => setInspectorTab('events')}
              >
                {`${ja ? 'イベント' : 'Events'} (${logs.length})`}
              </Button>
              <Button
                tone={inspectorTab === 'schema' ? 'accent' : 'quiet'}
                size="sm"
                onPress={() => setInspectorTab('schema')}
              >
                {ja ? 'カタログのスキーマ' : 'Catalog Schema'}
              </Button>
            </View>
            {inspectorTab === 'messages' ? (
              <Button tone="accent" size="sm" onPress={applyEditorInput}>
                {ja
                  ? presetId === 'streaming'
                    ? 'ストリームを適用'
                    : 'JSON を適用'
                  : presetId === 'streaming'
                    ? 'Apply stream'
                    : 'Apply JSON'}
              </Button>
            ) : inspectorTab === 'events' && logs.length > 0 ? (
              <Button tone="quiet" size="sm" onPress={() => setLogs([])}>
                {ja ? 'ログを消去' : 'Clear log'}
              </Button>
            ) : null}
          </View>

          {inspectorTab === 'messages' ? (
            <textarea
              aria-label={ja ? 'A2UI メッセージ JSON' : 'A2UI messages JSON'}
              value={jsonText}
              onChange={(event) => setJsonText(event.target.value)}
              spellCheck={false}
              className="min-h-72 w-full rounded-hozo-control border border-hozo-border bg-hozo-surface p-3 font-mono text-xs text-hozo-text"
            />
          ) : inspectorTab === 'events' ? (
            <View data-a2ui-events="" className="flex flex-col gap-2">
              {logs.length === 0 ? (
                <Text className="text-sm text-hozo-text-muted">
                  {ja
                    ? 'プレビューを操作するか、不正なデータを送信すると、レンダラーからエージェントへのメッセージを確認できます。'
                    : 'Interact with the live surface or inject an invalid payload to inspect renderer-to-agent messages.'}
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
