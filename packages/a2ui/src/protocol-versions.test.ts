import assert from 'node:assert/strict'
import { test } from 'node:test'
import { z } from 'zod'
import {
  createA2uiStore,
  defineA2uiCatalog,
  defineA2uiComponent,
  type RendererToAgentActionMessage,
} from '../dist/index.js'
import { ChecksSchema, exportCatalogJsonSchema, hozoUiSchemaCatalog } from '../dist/schemas.js'

// Each message here is written as its version's published schema has it (#2913):
// https://github.com/a2ui-project/a2ui/tree/e5b34f59902b75d491eb3a9221aefa97351d8ab4/specification

const catalog = defineA2uiCatalog({
  id: hozoUiSchemaCatalog.id,
  components: Array.from(hozoUiSchemaCatalog.components.values()).map((entry) =>
    defineA2uiComponent({ ...entry, presenter: () => null }),
  ),
})

type Version = '1.0' | 'v0.9.1'

function open(
  version: Version,
  components: readonly Record<string, unknown>[],
  surface: Record<string, unknown> = {},
  use = catalog,
) {
  const actions: RendererToAgentActionMessage[] = []
  const store = createA2uiStore({ catalogs: [use], onAction: (action) => actions.push(action) })
  const errors = store.processMessages([
    { version, createSurface: { surfaceId: 's', catalogId: use.id, ...surface } },
    { version, updateComponents: { surfaceId: 's', components } },
  ])
  return { store, errors, actions }
}

const field = (path: '@path' | 'path', checks: Record<string, unknown>) => ({
  id: 'root',
  component: 'TextField',
  label: 'Name',
  value: { [path]: '/name' },
  ...checks,
})

const required = { '@call': 'required', args: { value: { '@path': '/name' } } }

test('v1.0 @checks run, and the name used before is still read', () => {
  for (const key of ['@checks', 'checks']) {
    const { store, errors } = open('1.0', [
      field('@path', { [key]: [{ condition: required, message: 'Say who.' }] }),
    ])
    assert.deepEqual(errors, [])
    assert.deepEqual(store.validateSurface('s'), { root: ['Say who.'] })
    store.writeValue('s', { '@path': '/name' }, '/', 'Aki')
    assert.deepEqual(store.validateSurface('s'), {})
  }
})

test('one component cannot give its checks under both names', () => {
  const rules = [{ condition: required, message: 'Say who.' }]
  const { errors } = open('1.0', [field('@path', { '@checks': rules, checks: rules })])
  assert.equal(errors[0]?.error.code, 'VALIDATION_FAILED')
})

test('a custom catalog keeps the name its schema declares and takes messages with either', () => {
  for (const declared of ['checks', '@checks']) {
    const custom = defineA2uiCatalog({
      id: 'custom',
      components: [
        defineA2uiComponent({
          name: 'Code',
          schema: z.object({ [declared]: ChecksSchema.optional() }).strict(),
          presenter: () => null,
        }),
      ],
    })
    for (const written of ['checks', '@checks']) {
      const { store, errors } = open(
        '1.0',
        [{ id: 'root', component: 'Code', [written]: [{ condition: false, message: 'No.' }] }],
        {},
        custom,
      )
      assert.deepEqual(errors, [], `${written} sent to a schema with ${declared}`)
      assert.deepEqual(store.validateSurface('s'), { root: ['No.'] })
    }
  }
})

test('a v1.0 check without a message still fails with one', () => {
  const { store, errors } = open('1.0', [
    field('@path', {
      '@checks': [
        { condition: required },
        { condition: { '@path': '/result' } },
        { condition: { '@path': '/missing' } },
      ],
    }),
  ])
  assert.deepEqual(errors, [])
  store.processMessage({
    version: '1.0',
    updateDataModel: {
      surfaceId: 's',
      path: '/result',
      value: { valid: false, message: 'Taken.' },
    },
  })
  assert.deepEqual(store.validateSurface('s'), {
    root: ['This field is required.', 'Taken.', 'Enter a valid value.'],
  })
})

test('v1.0 @index is the position in a template, and nothing outside one', () => {
  const { store, errors } = open(
    '1.0',
    [
      { id: 'root', component: 'Column', children: { componentId: 'row', path: '/rows' } },
      { id: 'row', component: 'Text', text: { '@call': '@index', args: { offset: 1 } } },
      { id: 'plain', component: 'Text', text: { '@call': '@index' } },
    ],
    { dataModel: { rows: ['a', 'b', 'c'] } },
  )
  assert.deepEqual(errors, [])
  const surface = store.getSurface('s')
  const root = surface?.components.get('root')
  const row = surface?.components.get('row')
  const plain = surface?.components.get('plain')
  assert.ok(surface && root && row && plain)
  const refs = store.resolveChildren(surface, { componentId: 'row', path: '/rows' }, '/')
  assert.deepEqual(
    refs.map((ref) => store.resolveProps(surface, row, ref.scopePath).text),
    [1, 2, 3],
  )
  assert.equal(store.resolveProps(surface, plain, '/rows/2').text, 2)
  assert.equal(store.resolveProps(surface, plain, '/').text, undefined)
})

test('surface metadata (v1.0) and theme (v0.9.1) do not stop a surface from opening', () => {
  const text = [{ id: 'root', component: 'Text', text: 'Hello' }]
  assert.deepEqual(open('1.0', text, { metadata: { extensions: { trace: 1 } } }).errors, [])
  assert.deepEqual(open('v0.9.1', text, { theme: { primaryColor: '#00BFFF' } }).errors, [])
  assert.notDeepEqual(open('1.0', text, { theme: { primaryColor: '#00BFFF' } }).errors, [])
})

test('v0.9.1 function calls run, nested ones too', () => {
  const { store, errors } = open('v0.9.1', [
    field('path', {
      checks: [
        {
          condition: {
            call: 'and',
            args: {
              values: [
                { call: 'required', args: { value: { path: '/name' } }, returnType: 'boolean' },
                { call: 'length', args: { value: { path: '/name' }, min: 3 } },
              ],
            },
            returnType: 'boolean',
          },
          message: 'At least 3 letters.',
        },
      ],
    }),
  ])
  assert.deepEqual(errors, [])
  assert.deepEqual(store.validateSurface('s'), { root: ['At least 3 letters.'] })
  store.writeValue('s', { path: '/name' }, '/', 'Aki')
  assert.deepEqual(store.validateSurface('s'), {})
})

test('v0.9.1 calls are checked, and data that only looks like one is kept', () => {
  const unknown = open('v0.9.1', [
    field('path', { checks: [{ condition: { call: 'constructor', args: {} }, message: 'x' }] }),
  ])
  assert.equal(unknown.errors[0]?.error.path, '/components/0/checks/0/condition')

  const rows = [{ call: 'Standup', time: '10:00' }]
  const table = open('v0.9.1', [
    { id: 'root', component: 'Table', columns: [{ key: 'call', label: 'Call' }], rows },
  ])
  assert.deepEqual(table.errors, [])
  assert.deepEqual(table.store.getSurface('s')?.components.get('root')?.props.rows, rows)
})

test('replies and errors carry the version of the surface they answer', () => {
  for (const version of ['1.0', 'v0.9.1'] as const) {
    const action = { event: { name: 'save' } }
    const { store, actions } = open(version, [
      { id: 'root', component: 'Button', child: 'lbl', action },
      { id: 'lbl', component: 'Text', text: 'Save' },
    ])
    store.dispatchAction('s', 'root', action, '/')
    assert.equal(actions[0]?.version, version)

    const onSurface = store.processMessage({
      version,
      updateComponents: { surfaceId: 's', components: [{ id: 'a', component: 'Nope' }] },
    })
    const noSurface = store.processMessage({ version, deleteSurface: { surfaceId: 'gone' } })
    const noCatalog = store.processMessage({
      version,
      createSurface: { surfaceId: 'new', catalogId: 'nope' },
    })
    const malformed = store.processMessage({ version, createSurface: {} })
    for (const errors of [onSurface, noSurface, noCatalog, malformed])
      assert.equal(errors[0]?.version, version)
  }
})

test('the schema given to agents uses the v1.0 name for checks', () => {
  const { components } = exportCatalogJsonSchema(hozoUiSchemaCatalog) as {
    components: Record<string, { properties: Record<string, unknown> }>
  }
  assert.ok(components.TextField?.properties['@checks'])
  assert.equal(components.TextField?.properties.checks, undefined)
})
