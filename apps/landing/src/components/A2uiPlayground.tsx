import {
  A2uiSurface,
  type AgentToRendererMessage,
  createA2uiStore,
  type RendererToAgentActionMessage,
  type RendererToAgentErrorMessage,
} from '@hozo/a2ui'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import {
  exportCatalogJsonSchema,
  HOZO_A2UI_CATALOG_ID,
  hozoUiSchemaCatalog,
} from '@hozo/a2ui/schemas'
import { Text, View } from '@hozo/core'
import { Badge, Button } from '@hozo/ui'
import { useMemo, useState } from 'react'

const SURFACE_ID = 'playground'

type PresetId = 'approval' | 'form' | 'markdown' | 'security'
type InspectorTab = 'messages' | 'events' | 'schema'

interface Preset {
  readonly id: PresetId
  readonly label: string
  readonly summary: string
  readonly messages: readonly AgentToRendererMessage[]
}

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
              checks: [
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
              checks: [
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
  const [jsonText, setJsonText] = useState(() => JSON.stringify(PRESETS[0]!.messages, null, 2))
  const [parseError, setParseError] = useState<string | null>(null)
  const [logs, setLogs] = useState<readonly LogEntry[]>([])

  const [store] = useState(() => {
    const instance = createA2uiStore({
      catalogs: [hozoUiCatalog],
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

  const schemaText = useMemo(
    () => JSON.stringify(exportCatalogJsonSchema(hozoUiSchemaCatalog), null, 2),
    [],
  )

  const activePreset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!

  const loadMessages = (messages: readonly unknown[]) => {
    setParseError(null)
    if (store.getSurface(SURFACE_ID)) {
      store.processMessage({ version: '1.0', deleteSurface: { surfaceId: SURFACE_ID } })
    }
    const errors = store.processMessages(messages)
    if (errors.length > 0) {
      setParseError(`${errors[0]!.error.code}: ${errors[0]!.error.message}`)
      setInspectorTab('events')
    }
  }

  const selectPreset = (preset: Preset) => {
    setPresetId(preset.id)
    setJsonText(JSON.stringify(preset.messages, null, 2))
    setLogs([])
    loadMessages(preset.messages)
  }

  const applyEditorJson = () => {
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
      className="flex flex-col gap-4 rounded-hozo-surface border border-hozo-border bg-hozo-surface p-5 text-hozo-text"
    >
      <View className="flex flex-row flex-wrap items-center justify-between gap-3">
        <View className="flex flex-row flex-wrap gap-2">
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
        <Badge tone="neutral">{HOZO_A2UI_CATALOG_ID}</Badge>
      </View>

      <Text className="text-sm text-hozo-text-muted">{activePreset.summary}</Text>

      <View className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <View className="flex flex-col gap-3 rounded-hozo-surface border border-hozo-border bg-hozo-surface-sunken p-4">
          <View className="flex flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-xs font-semibold uppercase tracking-wide text-hozo-text-muted">
              Live A2UI Surface
            </Text>
            <View className="flex flex-row flex-wrap gap-2">
              {presetId === 'approval' ? (
                <Button tone="neutral" size="sm" onPress={sendUnblock}>
                  Simulate agent update
                </Button>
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

        <View className="flex flex-col gap-3 rounded-hozo-surface border border-hozo-border bg-hozo-surface-sunken p-4">
          <View className="flex flex-row flex-wrap items-center justify-between gap-2">
            <View className="flex flex-row flex-wrap gap-2">
              <Button
                tone={inspectorTab === 'messages' ? 'accent' : 'quiet'}
                size="sm"
                onPress={() => setInspectorTab('messages')}
              >
                Messages JSON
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
              <Button tone="accent" size="sm" onPress={applyEditorJson}>
                Apply JSON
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
