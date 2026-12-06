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
  getAtPointer,
  type RendererToAgentActionMessage,
  type RendererToAgentErrorMessage,
  setAtPointer,
} from '../dist/index.js'
import {
  exportCatalogJsonSchema,
  HOZO_A2UI_CATALOG_ID,
  hozoUiSchemaCatalog,
} from '../dist/schemas.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const probeCatalog = defineA2uiCatalog({
  id: hozoUiSchemaCatalog.id,
  description: hozoUiSchemaCatalog.description,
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
          renderChildren(props.children as ChildList | undefined),
        ),
    }),
  ),
})

test('@hozo/a2ui runtime and schema entry points require no DOM globals', () => {
  assert.equal(typeof globalThis.HTMLElement, 'undefined')
  assert.equal(typeof globalThis.document, 'undefined')
  assert.equal(HOZO_A2UI_CATALOG_ID, 'urn:hozo:a2ui:ui:v1')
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
          { id: 'root', component: 'Stack', children: ['title', 'btn'] },
          { id: 'title', component: 'Text', text: { '@path': '/title' } },
          {
            id: 'btn',
            component: 'Button',
            label: 'Approve',
            disabled: { '@path': '/blocked' },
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
            { id: 'root', component: 'Stack', children: ['title', 'btn'] },
            { id: 'title', component: 'Text', text: { path: '/title' } },
            {
              id: 'btn',
              component: 'Button',
              label: 'Approve',
              disabled: { path: '/blocked' },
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
          { id: 'root', component: 'Stack', children: ['msg', 'go'] },
          { id: 'msg', component: 'Text', text: { '@path': '/note' } },
          {
            id: 'go',
            component: 'Button',
            label: 'Ship',
            disabled: {
              '@call': 'not',
              args: { value: { '@call': 'required', args: { value: { '@path': '/note' } } } },
            },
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
  assert.equal(button().props.disabled, true)

  await act(() => {
    store.writeValue('gate', { '@path': '/note' }, '/', 'LGTM')
  })
  assert.equal(button().props.disabled, false)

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
      components: [{ id: 'bad', component: 'Button', label: 'X', className: 'bg-red-500' }],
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
    'Alert',
    'Badge',
    'Button',
    'Card',
    'CheckBox',
    'RadioGroup',
    'Separator',
    'Stack',
    'Switch',
    'Tabs',
    'Text',
    'TextField',
  ])
  for (const [name, schema] of Object.entries(doc.components)) {
    assert.equal(schema.additionalProperties, false, name)
    assert.equal(schema.properties.className, undefined, name)
    assert.equal(schema.properties.style, undefined, name)
  }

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
            component: 'Stack',
            children: ['headline', 'email', 'retries', 'code', 'confirm', 'submit'],
          },
          {
            id: 'headline',
            component: 'Text',
            text: {
              '@call': 'formatString',
              args: {
                template: 'Deploy {service} ({constructor})',
                values: { service: { '@path': '/service' } },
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
          {
            id: 'submit',
            component: 'Button',
            label: 'Apply',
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

  // formatString interpolates own keys and never leaks Object.prototype properties.
  assert.equal(
    tree!.root.findByType('ProbeText' as never).props.text,
    'Deploy billing ({constructor})',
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
    'formatString',
    'length',
    'not',
    'numeric',
    'or',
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
        { id: 'root', component: 'Tabs', tabs: [{ label: 'One', child: 'bad' }] },
        { id: 'bad', component: 'Forbidden' },
      ],
    },
  })
  assert.equal(errs[0]?.error.code, 'UNALLOWED_CHILD')
})
