import assert from 'node:assert/strict'
import { test } from 'node:test'
import React, { act } from 'react'
import { create, type ReactTestRenderer } from 'react-test-renderer'
import { z } from 'zod'
import {
  type A2uiAction,
  A2uiSurface,
  type ChildList,
  createA2uiStore,
  defineA2uiCatalog,
  defineA2uiComponent,
  extendA2uiCatalog,
  formatIsoDate,
  formatIsoDateTime,
  formatIsoTime,
  getAtPointer,
  parseIsoDate,
  parseIsoDateTime,
  parseIsoTime,
  type RendererToAgentActionMessage,
  type RendererToAgentErrorMessage,
  setAtPointer,
} from '../dist/index.js'
import {
  DateRangePickerSchema,
  exportCatalogJsonSchema,
  extendA2uiSchemaCatalog,
  HOZO_A2UI_CATALOG_ID,
  hozoUiSchemaCatalog,
} from '../dist/schemas.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

test('a range needs a visible label and a writable binding, not a literal or a callback', () => {
  const good = { label: 'Period', value: { '@path': '/period' } }
  assert.ok(DateRangePickerSchema.safeParse(good).success)
  for (const change of [
    { label: ' ' },
    { value: ['2028-02-28', '2028-02-29'] },
    { value: { '@path': '' } },
    { onChange: 'run' },
  ]) {
    assert.equal(DateRangePickerSchema.safeParse({ ...good, ...change }).success, false)
  }
})

const probeCatalog = defineA2uiCatalog({
  id: hozoUiSchemaCatalog.id,
  description: hozoUiSchemaCatalog.description,
  functions: hozoUiSchemaCatalog.functions,
  components: Array.from(hozoUiSchemaCatalog.components.values()).map((entry) =>
    defineA2uiComponent({
      name: entry.name,
      description: entry.description,
      schema: entry.schema,
      presenter: ({
        props,
        accessibility,
        validationErrors,
        componentId,
        renderChildren,
        dispatch,
      }) =>
        React.createElement(
          `Probe${entry.name}`,
          {
            componentId,
            ...props,
            accessibility,
            validationErrors,
            onPress: props.action ? () => dispatch(props.action as A2uiAction) : undefined,
          },
          renderChildren(
            (props.children as ChildList | undefined) ??
              (typeof props.child === 'string' ? [props.child] : undefined),
          ),
        ),
    }),
  ),
})

test('@hozo/a2ui runtime and schema entry points require no DOM globals', () => {
  assert.equal(typeof globalThis.HTMLElement, 'undefined')
  assert.equal(typeof globalThis.document, 'undefined')
  assert.equal(HOZO_A2UI_CATALOG_ID, 'urn:hozo:a2ui:ui:v2')
})

test('createA2uiStore reconciles v1.0 inline and v0.9.1 progressive surfaces identically', () => {
  const storeV1 = createA2uiStore({ catalogs: [probeCatalog] })
  const storeV091 = createA2uiStore({ catalogs: [probeCatalog] })

  assert.deepEqual(
    storeV1.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 's1',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [
          { id: 'root', component: 'Column', children: ['title', 'btn'] },
          { id: 'title', component: 'Text', text: { '@path': '/title' } },
          { id: 'btn_label', component: 'Text', text: 'Approve' },
          {
            id: 'btn',
            component: 'Button',
            child: 'btn_label',
            variant: 'primary',
            action: { event: { name: 'approve' } },
            '@checks': [
              {
                condition: { '@call': 'not', args: { value: { '@path': '/blocked' } } },
                message: 'Blocked',
              },
            ],
            '@accessibility': { label: { '@path': '/a11y' } },
          },
        ],
        dataModel: { title: 'Ready', blocked: true, a11y: 'Approve release' },
      },
    }),
    [],
  )

  assert.deepEqual(
    storeV091.processMessages([
      {
        version: 'v0.9.1',
        createSurface: { surfaceId: 's1', catalogId: HOZO_A2UI_CATALOG_ID },
      },
      {
        version: 'v0.9.1',
        updateComponents: {
          surfaceId: 's1',
          components: [
            { id: 'root', component: 'Column', children: ['title', 'btn'] },
            { id: 'title', component: 'Text', text: { path: '/title' } },
            { id: 'btn_label', component: 'Text', text: 'Approve' },
            {
              id: 'btn',
              component: 'Button',
              child: 'btn_label',
              variant: 'primary',
              action: { event: { name: 'approve' } },
              checks: [
                {
                  condition: { call: 'not', args: { value: { path: '/blocked' } } },
                  message: 'Blocked',
                },
              ],
              accessibility: { label: { path: '/a11y' } },
            },
          ],
        },
      },
      {
        version: 'v0.9.1',
        updateDataModel: {
          surfaceId: 's1',
          path: '/',
          value: { title: 'Ready', blocked: true, a11y: 'Approve release' },
        },
      },
    ]),
    [],
  )

  const s1 = storeV1.getSurface('s1')
  const s091 = storeV091.getSurface('s1')
  assert.ok(s1 && s091)
  assert.deepEqual(s1.dataModel, s091.dataModel)
  const b1 = s1.components.get('btn')
  const b091 = s091.components.get('btn')
  assert.ok(b1 && b091)
  assert.deepEqual(storeV1.resolveProps(s1, b1, '/'), storeV091.resolveProps(s091, b091, '/'))
  assert.deepEqual(
    storeV1.resolveAccessibility(s1, b1.accessibility, '/'),
    storeV091.resolveAccessibility(s091, b091.accessibility, '/'),
  )
})

test('A2uiSurface updates reactively, dispatches actions, and rejects raw className', async (t) => {
  const actions: RendererToAgentActionMessage[] = []
  const errors: RendererToAgentErrorMessage[] = []
  const store = createA2uiStore({
    catalogs: [probeCatalog],
    onAction: (msg) => actions.push(msg),
    onError: (err) => errors.push(err),
    now: () => '2026-12-06T00:00:00.000Z',
  })

  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'gate',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [
          { id: 'root', component: 'Column', children: ['msg', 'go'] },
          { id: 'msg', component: 'Text', text: { '@path': '/note' } },
          { id: 'go_label', component: 'Text', text: 'Ship' },
          {
            id: 'go',
            component: 'Button',
            child: 'go_label',
            '@checks': [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/note' } } },
                message: 'Enter a note first.',
              },
            ],
            action: {
              event: { name: 'ship', context: { note: { '@path': '/note' } } },
            },
          },
        ],
        dataModel: { note: '' },
      },
    }),
    [],
  )

  let tree: ReactTestRenderer | undefined
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: 'gate' }))
  })
  t.after(async () => {
    await act(() => tree?.unmount())
  })

  const button = () => tree!.root.findByType('ProbeButton' as never)
  assert.deepEqual(button().props.validationErrors, ['Enter a note first.'])

  await act(() => {
    store.writeValue('gate', { '@path': '/note' }, '/', 'LGTM')
  })
  assert.deepEqual(button().props.validationErrors, [])

  await act(() => {
    button().props.onPress()
  })
  assert.deepEqual(actions, [
    {
      version: '1.0',
      action: {
        name: 'ship',
        surfaceId: 'gate',
        sourceComponentId: 'go',
        timestamp: '2026-12-06T00:00:00.000Z',
        context: { note: 'LGTM' },
      },
    },
  ])

  const bad = store.processMessage({
    version: '1.0',
    updateComponents: {
      surfaceId: 'gate',
      components: [
        {
          id: 'bad',
          component: 'Button',
          child: 'go_label',
          action: { event: { name: 'bad' } },
          className: 'bg-red-500',
        },
      ],
    },
  })
  assert.equal(bad[0]?.error.code, 'VALIDATION_FAILED')
  assert.equal(errors.length, 1)

  const escaped = setAtPointer({}, '/a~1b/c~0d', 42)
  assert.equal(getAtPointer(escaped, '/a~1b/c~0d'), 42)
})

test('exportCatalogJsonSchema outputs JSON Schema 2020-12 with strict semantic schemas', () => {
  const doc = exportCatalogJsonSchema(hozoUiSchemaCatalog) as {
    $schema: string
    catalogId: string
    protocolVersion: string
    components: Record<
      string,
      { additionalProperties: boolean; properties: Record<string, unknown> }
    >
  }
  assert.equal(doc.$schema, 'https://json-schema.org/draft/2020-12/schema')
  assert.equal(doc.catalogId, HOZO_A2UI_CATALOG_ID)
  assert.equal(doc.protocolVersion, '1.0')
  assert.deepEqual(Object.keys(doc.components).sort(), [
    'Accordion',
    'Alert',
    'AudioPlayer',
    'Badge',
    'Button',
    'Card',
    'CheckBox',
    'ChoicePicker',
    'Column',
    'DateRangePicker',
    'DateTimeInput',
    'Divider',
    'Icon',
    'Image',
    'List',
    'Modal',
    'NumberInput',
    'Progress',
    'Row',
    'Select',
    'Slider',
    'Spinner',
    'Switch',
    'Table',
    'Tabs',
    'Text',
    'TextField',
    'Video',
  ])
  for (const [name, schema] of Object.entries(doc.components)) {
    assert.equal(schema.additionalProperties, false, name)
    assert.equal(schema.properties.className, undefined, name)
    assert.equal(schema.properties.style, undefined, name)
  }

  // Shared protocol subschemas are extracted into `$defs` and referenced via `$ref`
  // with zero illegal Draft 2020-12 fragment `$id`s and all `$ref` targets valid.
  const serialized = JSON.stringify(doc)
  assert.ok(
    serialized.length < 40_000,
    `expected compact catalog JSON Schema (< 40 KB), got ${serialized.length} chars`,
  )
  const defs = (doc as unknown as { $defs: Record<string, unknown> }).$defs
  for (const expectedDef of [
    'DataBinding',
    'FunctionCall',
    'DynamicString',
    'DynamicBoolean',
    'DynamicNumber',
    'DynamicValue',
    'ChildList',
    'AccessibilityAttributes',
    'Checks',
    'Action',
    'anyComponent',
  ]) {
    assert.ok(expectedDef in defs, `missing $defs.${expectedDef}`)
  }
  const verifyTree = (node: unknown, loc: string) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const [index, item] of node.entries()) verifyTree(item, `${loc}[${index}]`)
      return
    }
    const record = node as Record<string, unknown>
    if (typeof record.$id === 'string') {
      assert.equal(
        record.$id.includes('#'),
        false,
        `${loc}.$id must not contain a fragment: ${record.$id}`,
      )
    }
    if (typeof record.$ref === 'string') {
      if (record.$ref.startsWith('#/$defs/')) {
        const key = record.$ref.slice('#/$defs/'.length)
        assert.ok(key in defs, `broken $ref ${record.$ref} at ${loc}`)
      } else if (record.$ref.startsWith('#/components/')) {
        const key = record.$ref.slice('#/components/'.length)
        assert.ok(key in doc.components, `broken $ref ${record.$ref} at ${loc}`)
      } else {
        assert.fail(`unexpected $ref format ${record.$ref} at ${loc}`)
      }
    }
    for (const [k, v] of Object.entries(record)) verifyTree(v, `${loc}.${k}`)
  }
  verifyTree(doc, 'root')

  // Minimal custom catalog omits unused shared defs (e.g., Action, Checks, ChildList).
  const minimalDoc = exportCatalogJsonSchema({
    id: 'urn:hozo:test:minimal',
    components: new Map([
      [
        'Note',
        {
          name: 'Note',
          schema: z.object({ text: z.string() }).strict(),
        },
      ],
    ]),
  }) as { $defs: Record<string, unknown> }
  assert.equal('Action' in minimalDoc.$defs, false)
  assert.equal('Checks' in minimalDoc.$defs, false)
  assert.equal('ChildList' in minimalDoc.$defs, false)
  assert.ok('AccessibilityAttributes' in minimalDoc.$defs)
  assert.ok('anyComponent' in minimalDoc.$defs)

  const strictCatalog = defineA2uiCatalog({
    id: 'urn:hozo:test:parents',
    components: [
      defineA2uiComponent({
        name: 'Box',
        schema: z.object({ children: z.array(z.string()) }).strict(),
        allowedChildren: ['Leaf'],
        presenter: ({ props, renderChildren }) => renderChildren(props.children as ChildList),
      }),
      defineA2uiComponent({
        name: 'Leaf',
        schema: z.object({}).strict(),
        presenter: () => null,
      }),
      defineA2uiComponent({
        name: 'Other',
        schema: z.object({}).strict(),
        presenter: () => null,
      }),
    ],
  })
  const store = createA2uiStore({ catalogs: [strictCatalog] })
  const errs = store.processMessage({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      catalogId: strictCatalog.id,
      components: [
        { id: 'root', component: 'Box', children: ['other'] },
        { id: 'other', component: 'Other' },
      ],
    },
  })
  assert.equal(errs[0]?.error.code, 'UNALLOWED_CHILD')
})

test('validation functions, formatString, client-side checks, and sendDataModel work end-to-end', async (t) => {
  const actions: RendererToAgentActionMessage[] = []
  const store = createA2uiStore({
    catalogs: [probeCatalog],
    onAction: (msg) => actions.push(msg),
    now: () => '2026-12-06T00:00:00.000Z',
  })

  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'validation',
        catalogId: HOZO_A2UI_CATALOG_ID,
        sendDataModel: true,
        components: [
          {
            id: 'root',
            component: 'Column',
            children: ['headline', 'email', 'retries', 'code', 'confirm', 'submit'],
          },
          {
            id: 'headline',
            component: 'Text',
            text: {
              '@call': 'formatString',
              args: {
                // biome-ignore lint/suspicious/noTemplateCurlyInString: A2UI formatString interpolation
                value: 'Deploy ${/service}',
              },
            },
          },
          {
            id: 'email',
            component: 'TextField',
            label: 'Owner email',
            value: { '@path': '/form/email' },
            checks: [
              {
                condition: { '@call': 'email', args: { value: { '@path': '/form/email' } } },
                message: 'Enter a valid email address.',
              },
            ],
          },
          {
            id: 'retries',
            component: 'TextField',
            label: 'Retries',
            value: { '@path': '/form/retries' },
            checks: [
              {
                condition: {
                  '@call': 'numeric',
                  args: { value: { '@path': '/form/retries' }, min: 1, max: 5 },
                },
                message: 'Retries must be between 1 and 5.',
              },
            ],
          },
          {
            id: 'code',
            component: 'TextField',
            label: 'Ticket',
            value: { '@path': '/form/ticket' },
            checks: [
              {
                condition: {
                  '@call': 'regex',
                  args: { value: { '@path': '/form/ticket' }, pattern: '^INC-[0-9]+$' },
                },
                message: 'Use INC-<digits>.',
              },
              {
                condition: {
                  '@call': 'length',
                  args: { value: { '@path': '/form/ticket' }, min: 5, max: 12 },
                },
                message: 'Ticket must be 5-12 characters.',
              },
            ],
          },
          {
            id: 'confirm',
            component: 'Switch',
            label: 'Dry run',
            value: { '@path': '/form/dryRun' },
          },
          { id: 'submit_label', component: 'Text', text: 'Apply' },
          {
            id: 'submit',
            component: 'Button',
            child: 'submit_label',
            action: { event: { name: 'apply', context: { email: { '@path': '/form/email' } } } },
          },
        ],
        dataModel: {
          service: 'billing',
          form: { email: 'not-an-email', retries: '9', ticket: 'bad', dryRun: false },
        },
      },
    }),
    [],
  )

  let tree: ReactTestRenderer | undefined
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: 'validation' }))
  })
  t.after(async () => {
    await act(() => tree?.unmount())
  })

  // Basic's formatString interpolates `${/path}` expressions safely.
  assert.equal(
    tree!.root
      .findAllByType('ProbeText' as never)
      .find((node) => node.props.componentId === 'headline')!.props.text,
    'Deploy billing',
  )
  assert.deepEqual(store.validateSurface('validation'), {
    email: ['Enter a valid email address.'],
    retries: ['Retries must be between 1 and 5.'],
    code: ['Use INC-<digits>.', 'Ticket must be 5-12 characters.'],
  })

  const field = (id: string) =>
    tree!.root
      .findAllByType('ProbeTextField' as never)
      .find((node) => node.props.componentId === id)
  assert.deepEqual(field('email')!.props.validationErrors, ['Enter a valid email address.'])

  // Fixing the bound values clears validation errors reactively with zero round-trip.
  await act(() => {
    store.writeValue('validation', { '@path': '/form/email' }, '/', 'ops@hozo.dev')
    store.writeValue('validation', { '@path': '/form/retries' }, '/', '3')
    store.writeValue('validation', { '@path': '/form/ticket' }, '/', 'INC-402')
    store.writeValue('validation', { '@path': '/form/dryRun' }, '/', true)
  })
  assert.deepEqual(store.validateSurface('validation'), {})
  assert.deepEqual(field('email')!.props.validationErrors, [])

  // sendDataModel: true attaches a cloned snapshot; mutating it must not touch store state.
  await act(() => {
    tree!.root.findByType('ProbeButton' as never).props.onPress()
  })
  assert.equal(actions.length, 1)
  assert.deepEqual(actions[0]?.dataModel, {
    service: 'billing',
    form: { email: 'ops@hozo.dev', retries: '3', ticket: 'INC-402', dryRun: true },
  })
  ;(actions[0]!.dataModel as { service: string }).service = 'mutated'
  assert.equal(store.getSurface('validation')?.dataModel.service, 'billing')

  // Invalid regex patterns fail safely (false) instead of throwing.
  const badRegex = store.resolveDynamicValue(
    store.getSurface('validation')!,
    { '@call': 'regex', args: { value: 'abc', pattern: '[unclosed' } },
    '/',
  )
  assert.equal(badRegex, false)
})

test('Tabs child IDs participate in allowedChildren validation and JSON Schema lists function returnTypes', () => {
  const doc = exportCatalogJsonSchema(hozoUiSchemaCatalog) as {
    functions: Record<string, { returnType: string }>
  }
  assert.equal(doc.functions.email?.returnType, 'boolean')
  assert.equal(doc.functions.formatString?.returnType, 'string')
  assert.deepEqual(Object.keys(doc.functions).sort(), [
    'and',
    'email',
    'formatCurrency',
    'formatDate',
    'formatNumber',
    'formatString',
    'length',
    'not',
    'numeric',
    'openUrl',
    'or',
    'pluralize',
    'regex',
    'required',
  ])

  const tabCatalog = defineA2uiCatalog({
    id: 'urn:hozo:test:tabs',
    components: [
      defineA2uiComponent({
        name: 'Tabs',
        schema: hozoUiSchemaCatalog.components.get('Tabs')!.schema,
        allowedChildren: ['Panel'],
        presenter: () => null,
      }),
      defineA2uiComponent({
        name: 'Panel',
        schema: z.object({}).strict(),
        presenter: () => null,
      }),
      defineA2uiComponent({
        name: 'Forbidden',
        schema: z.object({}).strict(),
        presenter: () => null,
      }),
    ],
  })
  const store = createA2uiStore({ catalogs: [tabCatalog] })
  const errs = store.processMessage({
    version: '1.0',
    createSurface: {
      surfaceId: 'tab-check',
      catalogId: tabCatalog.id,
      components: [
        { id: 'root', component: 'Tabs', tabs: [{ title: 'One', child: 'bad' }] },
        { id: 'bad', component: 'Forbidden' },
      ],
    },
  })
  assert.equal(errs[0]?.error.code, 'UNALLOWED_CHILD')
})

test('writeValue supports string arrays (cloned) and null clearing', () => {
  const store = createA2uiStore({ catalogs: [probeCatalog] })
  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'multi',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [{ id: 'root', component: 'Text', text: 'ok' }],
        dataModel: { tags: ['web'], date: '2026-12-07' },
      },
    }),
    [],
  )

  const input = ['web', 'native']
  store.writeValue('multi', { '@path': '/tags' }, '/', input)
  input.push('mutated')
  assert.deepEqual(store.getSurface('multi')?.dataModel.tags, ['web', 'native'])

  store.writeValue('multi', { '@path': '/date' }, '/', null)
  assert.equal(store.getSurface('multi')?.dataModel.date, undefined)
})

test('validateSurface walks reachable template scopes, ignores orphans, and handles composite child containers', () => {
  const compositeCatalog = extendA2uiCatalog(probeCatalog, {
    id: 'urn:hozo:test:composite',
    components: [
      defineA2uiComponent({
        name: 'ModalBox',
        schema: z.object({ content: z.string(), trigger: z.string().optional() }).strict(),
        allowedChildren: ['TextField', 'Button'],
        presenter: () => null,
      }),
      defineA2uiComponent({
        name: 'AccordionBox',
        schema: z.object({ items: z.array(z.object({ child: z.string() }).strict()) }).strict(),
        allowedChildren: ['TextField'],
        presenter: () => null,
      }),
    ],
  })

  const store = createA2uiStore({ catalogs: [compositeCatalog] })
  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'scoped',
        catalogId: compositeCatalog.id,
        components: [
          { id: 'root', component: 'Column', children: ['rows', 'modal', 'acc'] },
          {
            id: 'rows',
            component: 'Column',
            children: { componentId: 'row_email', path: '/rows' },
          },
          {
            id: 'row_email',
            component: 'TextField',
            label: 'Email',
            value: { '@path': 'email' },
            checks: [
              {
                condition: { '@call': 'email', args: { value: { '@path': 'email' } } },
                message: 'Invalid row email.',
              },
            ],
          },
          { id: 'modal', component: 'ModalBox', content: 'modal_field' },
          {
            id: 'modal_field',
            component: 'TextField',
            label: 'Reason',
            value: { '@path': '/reason' },
            checks: [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/reason' } } },
                message: 'Reason required.',
              },
            ],
          },
          { id: 'acc', component: 'AccordionBox', items: [{ child: 'acc_field' }] },
          {
            id: 'acc_field',
            component: 'TextField',
            label: 'Notes',
            value: { '@path': '/notes' },
            checks: [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/notes' } } },
                message: 'Notes required.',
              },
            ],
          },
          {
            id: 'orphan_field',
            component: 'TextField',
            label: 'Orphan',
            value: { '@path': '/orphan' },
            checks: [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/orphan' } } },
                message: 'Should never be reported.',
              },
            ],
          },
        ],
        dataModel: {
          rows: [{ email: 'good@hozo.dev' }, { email: 'broken' }],
          reason: '',
          notes: '',
          orphan: '',
        },
      },
    }),
    [],
  )

  assert.deepEqual(store.validateSurface('scoped'), {
    'row_email@/rows/1': ['Invalid row email.'],
    modal_field: ['Reason required.'],
    acc_field: ['Notes required.'],
  })
  // Custom rootId validates only the subtree rooted at that component.
  assert.deepEqual(store.validateSurface('scoped', 'modal'), {
    modal_field: ['Reason required.'],
  })
  assert.deepEqual(store.validateSurface('scoped', 'missing-root'), {})

  // Composite child containers (`content`, `items[].child`) enforce allowedChildren.
  const modalErr = store.processMessage({
    version: '1.0',
    createSurface: {
      surfaceId: 'bad-modal',
      catalogId: compositeCatalog.id,
      components: [
        { id: 'root', component: 'ModalBox', content: 'bad' },
        { id: 'bad', component: 'Text', text: 'Not allowed' },
      ],
    },
  })
  assert.equal(modalErr[0]?.error.code, 'UNALLOWED_CHILD')

  const accErr = store.processMessage({
    version: '1.0',
    createSurface: {
      surfaceId: 'bad-acc',
      catalogId: compositeCatalog.id,
      components: [
        { id: 'root', component: 'AccordionBox', items: [{ child: 'bad' }] },
        { id: 'bad', component: 'Text', text: 'Not allowed' },
      ],
    },
  })
  assert.equal(accErr[0]?.error.code, 'UNALLOWED_CHILD')
})

test('extendA2uiCatalog and extendA2uiSchemaCatalog layer custom components safely', () => {
  const customSchema = z.object({ title: z.string() }).strict()
  const extendedSchemas = extendA2uiSchemaCatalog(hozoUiSchemaCatalog, {
    id: 'urn:example:a2ui:v1',
    components: [{ name: 'MetricTile', description: 'Domain KPI tile.', schema: customSchema }],
  })
  assert.equal(extendedSchemas.id, 'urn:example:a2ui:v1')
  assert.equal(extendedSchemas.components.has('MetricTile'), true)
  assert.equal(hozoUiSchemaCatalog.components.has('MetricTile'), false)
  const doc = exportCatalogJsonSchema(extendedSchemas) as {
    catalogId: string
    components: Record<string, unknown>
  }
  assert.equal(doc.catalogId, 'urn:example:a2ui:v1')
  assert.ok(doc.components.MetricTile)
  assert.ok(doc.components.Button)

  assert.throws(
    () =>
      extendA2uiSchemaCatalog(hozoUiSchemaCatalog, {
        id: 'urn:example:dup',
        components: [{ name: 'Button', schema: customSchema }],
      }),
    /already exists/,
  )
  const replacedSchemas = extendA2uiSchemaCatalog(hozoUiSchemaCatalog, {
    id: 'urn:example:replace',
    replace: true,
    components: [{ name: 'Button', schema: customSchema }],
  })
  assert.equal(replacedSchemas.components.get('Button')?.schema, customSchema)

  const extendedRuntime = extendA2uiCatalog(probeCatalog, {
    id: 'urn:example:a2ui:v1',
    components: [
      defineA2uiComponent({
        name: 'MetricTile',
        schema: customSchema,
        presenter: () => null,
      }),
    ],
  })
  assert.equal(extendedRuntime.components.has('MetricTile'), true)
  assert.equal(probeCatalog.components.has('MetricTile'), false)
  assert.throws(
    () =>
      extendA2uiCatalog(probeCatalog, {
        id: 'urn:example:reserved',
        components: [
          defineA2uiComponent({ name: 'Surface', schema: customSchema, presenter: () => null }),
        ],
      }),
    /reserved/,
  )
})

test('TextField(longText), Select, ChoicePicker, and Slider schemas enforce strict props and support checks', () => {
  const store = createA2uiStore({ catalogs: [probeCatalog] })
  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'rich-forms',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [
          { id: 'root', component: 'Column', children: ['notes', 'env', 'channels', 'canary'] },
          {
            id: 'notes',
            component: 'TextField',
            variant: 'longText',
            label: 'Incident summary',
            value: { '@path': '/notes' },
            '@checks': [
              {
                condition: { '@call': 'length', args: { value: { '@path': '/notes' }, min: 5 } },
                message: 'Provide at least 5 characters.',
              },
            ],
          },
          {
            id: 'env',
            component: 'Select',
            label: 'Environment',
            placeholder: 'Pick an environment',
            value: { '@path': '/env' },
            options: [
              { label: 'Staging', value: 'staging' },
              { label: 'Production', value: 'production' },
            ],
            '@checks': [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/env' } } },
                message: 'Select an environment.',
              },
            ],
          },
          {
            id: 'channels',
            component: 'ChoicePicker',
            variant: 'multipleSelection',
            label: 'Alert channels',
            value: { '@path': '/channels' },
            options: [
              { label: 'Slack', value: 'slack' },
              { label: 'PagerDuty', value: 'pagerduty' },
            ],
            '@checks': [
              {
                condition: { '@call': 'length', args: { value: { '@path': '/channels' }, min: 1 } },
                message: 'Pick at least one channel.',
              },
            ],
          },
          {
            id: 'canary',
            component: 'Slider',
            label: 'Canary percent',
            value: { '@path': '/canary' },
            min: 0,
            max: 100,
            steps: 20,
            '@checks': [
              {
                condition: {
                  '@call': 'numeric',
                  args: { value: { '@path': '/canary' }, min: 10, max: 50 },
                },
                message: 'Keep canary between 10 and 50.',
              },
            ],
          },
        ],
        dataModel: { notes: 'hi', env: '', channels: [], canary: 5 },
      },
    }),
    [],
  )

  assert.deepEqual(store.validateSurface('rich-forms'), {
    notes: ['Provide at least 5 characters.'],
    env: ['Select an environment.'],
    channels: ['Pick at least one channel.'],
    canary: ['Keep canary between 10 and 50.'],
  })

  store.writeValue('rich-forms', { '@path': '/notes' }, '/', 'Elevated 5xx errors')
  store.writeValue('rich-forms', { '@path': '/env' }, '/', 'production')
  store.writeValue('rich-forms', { '@path': '/channels' }, '/', ['slack', 'pagerduty'])
  store.writeValue('rich-forms', { '@path': '/canary' }, '/', 25)
  assert.deepEqual(store.validateSurface('rich-forms'), {})

  // Strict schemas reject non-positive Slider steps and raw className on controls.
  const badStep = store.processMessage({
    version: '1.0',
    updateComponents: {
      surfaceId: 'rich-forms',
      components: [
        {
          id: 'bad_slider',
          component: 'Slider',
          label: 'X',
          max: 100,
          value: { '@path': '/canary' },
          steps: 0,
        },
      ],
    },
  })
  assert.equal(badStep[0]?.error.code, 'VALIDATION_FAILED')
})

test('civil ISO-8601 helpers parse and format dates, times, and datetimes without timezone drift', () => {
  assert.deepEqual(parseIsoDate('2024-02-29'), { year: 2024, month: 2, day: 29 })
  assert.equal(parseIsoDate('2026-02-29'), null)
  assert.equal(parseIsoDate('2026-13-01'), null)
  assert.equal(parseIsoDate('not-a-date'), null)
  assert.equal(formatIsoDate({ year: 2026, month: 7, day: 4 }), '2026-07-04')

  assert.deepEqual(parseIsoTime('09:30'), { hour: 9, minute: 30 })
  assert.deepEqual(parseIsoTime('23:59:45'), { hour: 23, minute: 59, second: 45 })
  assert.equal(parseIsoTime('24:00'), null)
  assert.equal(formatIsoTime({ hour: 8, minute: 5 }), '08:05')
  assert.equal(formatIsoTime({ hour: 8, minute: 5, second: 30 }), '08:05:30')

  assert.deepEqual(parseIsoDateTime('2026-12-10T14:30'), {
    year: 2026,
    month: 12,
    day: 10,
    hour: 14,
    minute: 30,
  })
  assert.equal(parseIsoDateTime('2026-02-30T10:00'), null)
  assert.equal(
    formatIsoDateTime({ year: 2026, month: 12, day: 10, hour: 14, minute: 5 }),
    '2026-12-10T14:05',
  )
})

test('DateTimeInput, Accordion, and Modal schemas validate props, graph children, and checks', () => {
  const store = createA2uiStore({ catalogs: [probeCatalog] })
  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'stage3',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [
          { id: 'root', component: 'Column', children: ['date_in', 'acc', 'modal'] },
          {
            id: 'date_in',
            component: 'DateTimeInput',
            label: 'Release date',
            enableDate: true,
            value: { '@path': '/date' },
            min: '2026-12-01',
            max: '2026-12-31',
            '@checks': [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/date' } } },
                message: 'Pick a release date.',
              },
            ],
          },
          {
            id: 'acc',
            component: 'Accordion',
            multiple: true,
            defaultExpanded: ['details'],
            items: [{ id: 'details', title: 'Audit', child: 'acc_input' }],
          },
          {
            id: 'acc_input',
            component: 'DateTimeInput',
            label: 'Window time',
            enableTime: true,
            value: { '@path': '/time' },
            '@checks': [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/time' } } },
                message: 'Pick a time.',
              },
            ],
          },
          { id: 'modal_trigger_text', component: 'Text', text: 'Open schedule modal' },
          {
            id: 'modal_trigger',
            component: 'Button',
            child: 'modal_trigger_text',
            variant: 'primary',
            action: { event: { name: 'open_schedule' } },
          },
          {
            id: 'modal',
            component: 'Modal',
            trigger: 'modal_trigger',
            content: 'modal_dt',
          },
          {
            id: 'modal_dt',
            component: 'DateTimeInput',
            label: 'Cutover timestamp',
            enableDate: true,
            enableTime: true,
            value: { '@path': '/cutover' },
            '@checks': [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/cutover' } } },
                message: 'Set a cutover timestamp.',
              },
            ],
          },
        ],
        dataModel: { date: '', time: '', cutover: '' },
      },
    }),
    [],
  )

  assert.deepEqual(store.validateSurface('stage3'), {
    date_in: ['Pick a release date.'],
    acc_input: ['Pick a time.'],
    modal_dt: ['Set a cutover timestamp.'],
  })

  store.writeValue('stage3', { '@path': '/date' }, '/', '2026-12-15')
  store.writeValue('stage3', { '@path': '/time' }, '/', '10:30')
  store.writeValue('stage3', { '@path': '/cutover' }, '/', '2026-12-15T10:30')
  assert.deepEqual(store.validateSurface('stage3'), {})

  const badMode = store.processMessage({
    version: '1.0',
    updateComponents: {
      surfaceId: 'stage3',
      components: [
        {
          id: 'bad_dt',
          component: 'DateTimeInput',
          label: 'X',
          mode: 'week',
          value: { '@path': '/date' },
        },
      ],
    },
  })
  assert.equal(badMode[0]?.error.code, 'VALIDATION_FAILED')
})

test('unified catalog mixes Basic components (Icon, Image, Row) with Hozo extensions on one surface and rejects removed v1 names', () => {
  const store = createA2uiStore({ catalogs: [probeCatalog] })
  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'mixed-unified',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [
          { id: 'root', component: 'Row', align: 'center', children: ['icon', 'badge', 'alert'] },
          { id: 'icon', component: 'Icon', name: 'check' },
          { id: 'badge', component: 'Badge', text: 'Live', tone: 'accent' },
          { id: 'alert', component: 'Alert', text: 'All systems nominal', weight: 1 },
        ],
      },
    }),
    [],
  )

  // Legacy v1 catalogId is rejected as unknown, and removed duplicate component names fail validation.
  const oldCatalog = store.processMessage({
    version: '1.0',
    createSurface: {
      surfaceId: 'legacy-v1',
      catalogId: 'urn:hozo:a2ui:ui:v1',
      components: [{ id: 'root', component: 'Text', text: 'old' }],
    },
  })
  assert.equal(oldCatalog[0]?.error.code, 'UNKNOWN_CATALOG')

  for (const removed of ['Stack', 'Separator', 'TextArea', 'MultiSelect', 'RadioGroup']) {
    const errors = store.processMessage({
      version: '1.0',
      updateComponents: {
        surfaceId: 'mixed-unified',
        components: [{ id: `bad_${removed}`, component: removed }],
      },
    })
    assert.equal(errors[0]?.error.code, 'UNKNOWN_COMPONENT', removed)
  }
})

test('Progress, Spinner, NumberInput, and Table schemas enforce strict bounds and checks', () => {
  const store = createA2uiStore({ catalogs: [probeCatalog] })
  assert.deepEqual(
    store.processMessage({
      version: '1.0',
      createSurface: {
        surfaceId: 'stage4',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [
          {
            id: 'root',
            component: 'Column',
            children: ['progress', 'busy', 'spinner', 'replicas', 'table', 'inline_table'],
          },
          {
            id: 'progress',
            component: 'Progress',
            label: 'Rollout progress',
            value: { '@path': '/rollout/percent' },
            max: 100,
          },
          { id: 'busy', component: 'Progress', label: 'Syncing cluster' },
          { id: 'spinner', component: 'Spinner', size: 'sm', label: 'Checking pods' },
          {
            id: 'replicas',
            component: 'NumberInput',
            label: 'Replica count',
            value: { '@path': '/rollout/replicas' },
            min: 1,
            max: 10,
            step: 1,
            checks: [
              {
                condition: {
                  '@call': 'numeric',
                  args: { value: { '@path': '/rollout/replicas' }, min: 2, max: 10 },
                },
                message: 'Run at least 2 replicas.',
              },
            ],
          },
          {
            id: 'table',
            component: 'Table',
            caption: 'Cluster health',
            columns: [
              { key: 'region', label: 'Region' },
              { key: 'latencyMs', label: 'p95 (ms)', align: 'end' },
            ],
            rows: { '@path': '/regions' },
            emptyMessage: 'No regions reported.',
          },
          {
            id: 'inline_table',
            component: 'Table',
            columns: [{ key: 'name', label: 'Check' }],
            rows: [{ name: 'lint' }, { name: 'typecheck' }],
          },
        ],
        dataModel: {
          rollout: { percent: 65, replicas: 1 },
          regions: [
            { region: 'us-east', latencyMs: 42 },
            { region: 'ap-northeast', latencyMs: 58 },
          ],
        },
      },
    }),
    [],
  )

  assert.deepEqual(store.validateSurface('stage4'), {
    replicas: ['Run at least 2 replicas.'],
  })
  store.writeValue('stage4', { '@path': '/rollout/replicas' }, '/', 3)
  assert.deepEqual(store.validateSurface('stage4'), {})

  for (const invalid of [
    { id: 'bad_progress', component: 'Progress', label: 'X', max: 0 },
    { id: 'bad_spinner', component: 'Spinner', size: 'xl' },
    { id: 'bad_num', component: 'NumberInput', label: 'N', value: { '@path': '/n' }, step: 0 },
    {
      id: 'bad_table_align',
      component: 'Table',
      columns: [{ key: 'a', label: 'A', align: 'center' }],
      rows: { '@path': '/regions' },
    },
    {
      id: 'bad_table_call',
      component: 'Table',
      columns: [{ key: 'a', label: 'A' }],
      rows: [{ a: 1, '@call': 'or' }],
    },
    {
      id: 'bad_table_style',
      component: 'Table',
      columns: [{ key: 'a', label: 'A' }],
      rows: { '@path': '/regions' },
      className: 'w-full',
    },
  ]) {
    const errors = store.processMessage({
      version: '1.0',
      updateComponents: { surfaceId: 'stage4', components: [invalid] },
    })
    assert.equal(errors[0]?.error.code, 'VALIDATION_FAILED', JSON.stringify(invalid))
  }
})
