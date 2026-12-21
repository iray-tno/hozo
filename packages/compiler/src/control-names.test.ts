import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { buildControlNames } from './control-names.ts'
import { parseOwnerPackageShadow } from './owner-package.ts'

const root = path.resolve('/pkg')
const files: Record<string, string> = {
  [path.join(root, 'index.ts')]: `export { HozoField as Field, HozoField } from './field.tsx'
export { Wrapped } from './wrapped.tsx'`,
  [path.join(root, 'index.native.ts')]:
    `export { HozoField as Field, HozoField } from './field.native.tsx'
export { Wrapped } from './wrapped.tsx'`,
  [path.join(root, 'field.tsx')]: `import { useId } from 'react'
export function HozoField({ label, children }) {
  const id = useId()
  return <div><label htmlFor={id}>{label}</label>{children({ id })}</div>
}`,
  [path.join(root, 'field.native.tsx')]: `export function HozoField({ label, children }) {
  const labelId = useId()
  return <View><Text nativeID={labelId}>{label}</Text>{children({ accessibilityLabel: label, accessibilityLabelledBy: labelId })}</View>
}`,
  [path.join(root, 'wrapped.tsx')]: `import { Field } from '@dep/form'
export function Wrapped({ className, ...rest }) { return <Field {...rest} className={className} /> }`,
}

test('control names follow each entry, and a forward reads its dependency', () => {
  const names = buildControlNames({
    entry: path.join(root, 'index.ts'),
    nativeEntry: path.join(root, 'index.native.ts'),
    readSource: (file) => files[file],
    dependency: (specifier) =>
      specifier === '@dep/form' ? { Field: { web: ['id'], native: ['nativeKey'] } } : undefined,
  })
  assert.deepEqual(names, {
    Field: { native: ['accessibilityLabel', 'accessibilityLabelledBy'], web: ['id'] },
    HozoField: { native: ['accessibilityLabel', 'accessibilityLabelledBy'], web: ['id'] },
    Wrapped: { native: ['nativeKey'], web: ['id'] },
  })
})

test('a forward to a package that says nothing is dropped', () => {
  const names = buildControlNames({
    entry: path.join(root, 'index.ts'),
    readSource: (file) => files[file],
    dependency: () => undefined,
  })
  assert.equal(names.Wrapped, undefined)
  // Without a Native entry the Web one stands for both, but a `<label for>`
  // names nothing on Native.
  assert.deepEqual(names.Field, { web: ['id'] })
})

test('the manifest reader bounds control names to published exports', () => {
  const manifest = (controlNames: unknown) =>
    JSON.stringify({
      version: 2,
      exports: [{ name: 'Field', owners: [] }],
      owners: null,
      textPublish: [],
      textForwarding: {},
      candidates: [],
      helpers: [],
      compiledByConsumer: false,
      controlNames,
    })
  assert.deepEqual(parseOwnerPackageShadow(manifest({ Field: { web: ['id'] } })).controlNames, {
    Field: { web: ['id'] },
  })
  assert.throws(() => parseOwnerPackageShadow(manifest({ Other: { web: ['id'] } })))
  assert.throws(() => parseOwnerPackageShadow(manifest({ Field: { web: [] } })))
  assert.throws(() => parseOwnerPackageShadow(manifest({ Field: { ios: ['id'] } })))
})
