import assert from 'node:assert/strict'
import test from 'node:test'
import { ownerFixtureShadow } from '../../../scripts/style-slots/owner-fixture.mjs'
import { textForwardingModule } from './manifest.ts'
import {
  OWNER_MANIFEST_MAX_BYTES,
  OWNER_PACKAGE_SCHEMA,
  parseOwnerPackageShadow,
} from './owner-package.ts'

const owners = JSON.parse(ownerFixtureShadow('BottomSheet.handle'))
function example() {
  return {
    schema: OWNER_PACKAGE_SCHEMA,
    owners,
    exports: [
      { name: 'Sheet', owners: ['BottomSheet.handle'] },
      { name: 'cn', owners: [] },
    ],
    candidates: ['p-4', 'hover:bg-red-500'],
    helpers: ['cn'],
    compiledByConsumer: true,
    textForwarding: {
      version: 1,
      textForwarding: {
        Sheet: {
          props: [{ name: 'size', values: ['sm'], default: 'sm' }],
          variants: [{ when: ['sm'], classes: 'text-sm' }],
        },
      },
    },
  }
}
test('package channels keep aliases, finite candidates, helper exports and readable v1 text facts as data', () => {
  const value = parseOwnerPackageShadow(JSON.stringify(example()))
  assert.equal(value.owners!.contracts[0]!.audit, 'audited')
  assert.equal(value.exports[0]!.name, 'Sheet')
  assert.deepEqual(value.helpers, ['cn'])
  assert.equal(textForwardingModule('kit', value.textForwarding).components[0]!.name, 'Sheet')
  const empty = {
    ...example(),
    owners: null,
    exports: [],
    helpers: [],
    candidates: [],
    textForwarding: { version: 1, textForwarding: {} },
  }
  assert.deepEqual(parseOwnerPackageShadow(JSON.stringify(empty)).candidates, [])
})
test('absent channels, invented mappings, bad references and unknown audit vocabulary fail', () => {
  const invalid = []
  for (const key of Object.keys(example())) {
    const value = example()
    delete value[key]
    invalid.push(value)
  }
  invalid.push({ ...example(), primitive: 'View' }, { ...example(), compiledByConsumer: 'true' })
  const badRef = example()
  badRef.exports[0].owners = ['Other.handle']
  invalid.push(badRef)
  const badHelper = example()
  badHelper.helpers = ['missing']
  invalid.push(badHelper)
  const audited = structuredClone(example())
  audited.owners.contracts[0].audit = 'certified'
  invalid.push(audited)
  for (const input of invalid)
    assert.throws(() => parseOwnerPackageShadow(JSON.stringify(input)), /Invalid owner/)
})

test('package audit declarations remain data, not a manifest-supplied certificate', () => {
  const input = example()
  input.owners.contracts[0].audit = 'audited'
  const parsed = parseOwnerPackageShadow(JSON.stringify(input))
  assert.equal(parsed.owners!.contracts[0]!.audit, 'audited')
  assert.deepEqual(parsed.candidates, input.candidates)
  assert.equal(parsed.compiledByConsumer, input.compiledByConsumer)
  assert.throws(
    () => parseOwnerPackageShadow(JSON.stringify({ ...input, auditEvidence: { passed: true } })),
    /Invalid owner/,
  )
})
test('budgets, duplicate tokens and malformed legacy forwarding fail explicitly', () => {
  for (const candidates of [
    ['p-4', 'p-4'],
    ['p-4 p-2'],
    [''],
    ['x'.repeat(513)],
    Array.from({ length: 1025 }, (_, i) => `c${i}`),
  ])
    assert.throws(
      () => parseOwnerPackageShadow(JSON.stringify({ ...example(), candidates })),
      /Invalid owner package/,
    )
  for (const mutate of [
    (value) => {
      value.textForwarding.version = 3
    },
    (value) => {
      value.exports[0].primitive = 'not a name'
    },
    (value) => {
      value.textPublish = [{ name: 'Missing', sharesState: true }]
    },
    (value) => {
      value.textPublish = [{ name: value.exports[0].name, sharesState: 'yes' }]
    },
    (value) => {
      const row = { name: value.exports[0].name, sharesState: true }
      value.textPublish = [row, row]
    },
    (value) => {
      value.textForwarding.textForwarding.Sheet.props[0].default = 'lg'
    },
    (value) => {
      value.textForwarding.textForwarding.Sheet.variants[0].when = ['lg']
    },
    (value) => {
      value.exports[0].name = '__proto__'
    },
  ]) {
    const value = example()
    mutate(value)
    assert.throws(() => parseOwnerPackageShadow(JSON.stringify(value)), /Invalid owner package/)
  }
  const overLegacy64k = `${JSON.stringify(example())}${' '.repeat(70_000)}`
  assert.ok(Buffer.byteLength(overLegacy64k, 'utf8') > 65_536)
  assert.equal(parseOwnerPackageShadow(overLegacy64k).schema, OWNER_PACKAGE_SCHEMA)
  assert.throws(() => parseOwnerPackageShadow(' '.repeat(OWNER_MANIFEST_MAX_BYTES + 1)), /size/)
  assert.throws(() => parseOwnerPackageShadow(`\ufeff${JSON.stringify(example())}`), /JSON/)
})
