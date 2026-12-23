import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  A2UI_BASIC_CATALOG_ID,
  A2UI_BASIC_CATALOG_V0_9_ID,
  A2UI_BASIC_ICON_NAMES,
  a2uiBasicSchemaCatalog,
  a2uiBasicSchemaCatalogV0_9,
} from '../dist/basic-schemas.js'
import { exportCatalogJsonSchema } from '../dist/schemas.js'

const accepts = (catalog: typeof a2uiBasicSchemaCatalog, name: string, props: object) =>
  catalog.components.get(name)?.schema.safeParse(props).success

test('each protocol version has its catalog under the id agents send', () => {
  assert.equal(a2uiBasicSchemaCatalog.id, A2UI_BASIC_CATALOG_ID)
  assert.equal(a2uiBasicSchemaCatalogV0_9.id, A2UI_BASIC_CATALOG_V0_9_ID)
  assert.deepEqual(
    [...a2uiBasicSchemaCatalogV0_9.components.keys()].sort(),
    [...a2uiBasicSchemaCatalog.components.keys()].sort(),
  )
})

test('props v1.0 dropped are read from v0.9.1 only', () => {
  for (const [name, props] of [
    ['Text', { text: 'Title', variant: 'h1' }],
    ['List', { children: ['a'], listStyle: 'ordered' }],
  ] as const) {
    assert.equal(accepts(a2uiBasicSchemaCatalogV0_9, name, props), true, name)
    assert.equal(accepts(a2uiBasicSchemaCatalog, name, props), false, name)
  }
})

test('the 59 named icons are the ones an agent may write', () => {
  assert.equal(A2UI_BASIC_ICON_NAMES.length, 59)
  assert.equal(accepts(a2uiBasicSchemaCatalog, 'Icon', { name: 'skipNext' }), true)
  assert.equal(accepts(a2uiBasicSchemaCatalog, 'Icon', { name: { '@path': '/icon' } }), true)
  assert.equal(accepts(a2uiBasicSchemaCatalog, 'Icon', { name: 'rocket' }), false)
})

test('every component takes a weight, and none takes a style', () => {
  const { components, functions } = exportCatalogJsonSchema(a2uiBasicSchemaCatalog) as {
    components: Record<
      string,
      { properties: Record<string, unknown>; additionalProperties: boolean }
    >
    functions: Record<string, unknown>
  }
  for (const [name, schema] of Object.entries(components)) {
    assert.ok(schema.properties.weight, `${name} has no weight`)
    assert.equal(schema.additionalProperties, false, name)
    assert.equal('className' in schema.properties || 'style' in schema.properties, false, name)
  }
  assert.equal(Object.keys(functions).length, 14)
})
