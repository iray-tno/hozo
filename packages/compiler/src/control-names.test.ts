import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { buildControlNames, exportedNames } from './control-names.ts'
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

test("a dependency's manifest tells the compiler what names a render prop's control", async () => {
  const { mkdirSync, mkdtempSync, readFileSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { createCompiler } = await import('./index.ts')
  const { dependencyControlNames } = await import('./manifest.ts')

  // The manifest @hozo/form publishes, installed where a project finds it.
  const published = readFileSync(
    path.join(import.meta.dirname, '../../form/hozo.manifest.json'),
    'utf8',
  )
  const project = mkdtempSync(path.join(tmpdir(), 'hozo-control-names-'))
  const installed = path.join(project, 'node_modules', '@hozo', 'form')
  mkdirSync(installed, { recursive: true })
  writeFileSync(
    path.join(project, 'package.json'),
    JSON.stringify({ dependencies: { '@hozo/form': '*' } }),
  )
  writeFileSync(
    path.join(installed, 'package.json'),
    JSON.stringify({ name: '@hozo/form', hozo: { manifest: 'hozo.manifest.json' } }),
  )
  writeFileSync(path.join(installed, 'hozo.manifest.json'), published)

  const { modules, key } = dependencyControlNames(project)
  assert.notEqual(key, '')
  const field = modules
    .find((module) => module.module === '@hozo/form')
    ?.components.find((component) => component.name === 'Field')
  assert.deepEqual(field?.web, ['id'])

  const compiler = createCompiler()
  compiler.setControlNames(modules)
  const unnamed = (body: string, native: boolean) => {
    const source = `import { TextInput } from 'react-native'
import { Field } from '@hozo/form'
export function Name() {
  return <Field label="Name">{${body}}</Field>
}
`
    const components = native ? compiler.compileNative(source) : compiler.compile(source)
    return components
      .flatMap((component) => component.diagnostics)
      .filter((d) => d.code === 'A11Y_MISSING_ACCESSIBLE_NAME')
      .map((d) => d.message)
  }

  // Wired for both platforms.
  assert.deepEqual(unnamed('(control) => <TextInput {...control} />', false), [])
  assert.deepEqual(unnamed('(control) => <TextInput {...control} />', true), [])
  // The id names it on the Web only.
  assert.deepEqual(unnamed('(control) => <TextInput nativeID={control.id} />', false), [])
  const [native] = unnamed('(control) => <TextInput nativeID={control.id} />', true)
  assert.match(native ?? '', /names its control on Native.*\{\.\.\.control\}/s)
  // The argument left unused.
  for (const platform of [false, true]) {
    const [message] = unnamed('() => <TextInput />', platform)
    assert.match(message ?? '', /does not use the argument `Field` hands it/)
  }
})

// What `hozo manifest` checks a declared name against (#2852).
test("exported names follow the package's own stars, and give up on another package's", () => {
  const tree: Record<string, string> = {
    [path.join(root, 'index.ts')]: `export * from './parts'
export { HozoField as Field } from './field.tsx'
export type { Props } from './types'
export default function Root() {}`,
    [path.join(root, 'parts', 'index.ts')]: `export * from './label'
export const Hint = () => null`,
    [path.join(root, 'parts', 'label.tsx')]: 'export function Label() {}\nexport default Label',
    [path.join(root, 'parts', 'label.native.tsx')]: 'export function NativeLabel() {}',
    [path.join(root, 'open.ts')]: `export * from 'other-lib'\nexport const Mine = 1`,
    [path.join(root, 'broken.ts')]: 'export function (',
  }
  const read = (file: string) => tree[file]
  const names = (entry: string, native: boolean) => {
    const found = exportedNames(path.join(root, entry), native, read)
    return found && [...found].sort()
  }
  // A star passes on everything but the default.
  assert.deepEqual(names('index.ts', false), ['Field', 'Hint', 'Label', 'default'])
  assert.deepEqual(names('index.ts', true), ['Field', 'Hint', 'NativeLabel', 'default'])
  assert.equal(names('open.ts', false), undefined)
  assert.equal(names('broken.ts', false), undefined)
})

test('a static goes where its export goes, and is read from the file it comes from', () => {
  const tree: Record<string, string> = {
    [path.join(root, 'index.ts')]: `export { Compound as Form } from './form'
export { Looped } from './loop-a'`,
    [path.join(root, 'form.tsx')]: `import { Field } from './field'
import { Field as Theirs } from '@dep/form'
export function Compound() {}
Compound.Field = Field
Compound.Theirs = Theirs`,
    [path.join(root, 'field.tsx')]: files[path.join(root, 'field.tsx')]!.replace(
      'HozoField',
      'Field',
    ),
    [path.join(root, 'field.native.tsx')]: files[path.join(root, 'field.native.tsx')]!.replace(
      'HozoField',
      'Field',
    ),
    // Two files that hand their children to each other name nothing.
    [path.join(root, 'loop-a.tsx')]: `import { Looped as B } from './loop-b'
export function Looped({ ...rest }) { return <B {...rest} /> }`,
    [path.join(root, 'loop-b.tsx')]: `import { Looped as A } from './loop-a'
export function Looped({ ...rest }) { return <A {...rest} /> }`,
  }
  assert.deepEqual(
    buildControlNames({
      entry: path.join(root, 'index.ts'),
      dependency: (specifier) =>
        specifier === '@dep/form' ? { Field: { web: ['theirId'] } } : undefined,
      readSource: (file) => tree[file],
    }),
    {
      'Form.Field': { native: ['accessibilityLabel', 'accessibilityLabelledBy'], web: ['id'] },
      'Form.Theirs': { web: ['theirId'] },
    },
  )
})

test("names are read through `export *`, which the file's own exports win over", () => {
  const field = (name: string, key: string) => `export function ${name}({ children }) {
  const id = useId()
  return <><label htmlFor={id} />{children({ ${key}: id })}</>
}`
  const tree: Record<string, string> = {
    [path.join(root, 'index.ts')]: `export * from './parts'
export * from './more'
export * from 'other-lib'
export const Mine = 1`,
    [path.join(root, 'parts', 'index.ts')]: `export * from './field'
export * from '../index'`,
    [path.join(root, 'parts', 'field.tsx')]: [
      "import { memo } from 'react'",
      field('Base', 'id'),
      field('Mine', 'id'),
      field('Twice', 'id'),
      'export const Field = memo(Base)',
      'export function Form() {}',
      'Form.Field = Field',
    ].join('\n'),
    // The same component by two ways is one; two under one name are none.
    [path.join(root, 'more.tsx')]: `export { Field } from './parts/field'
${field('Twice', 'inputId')}`,
  }
  assert.deepEqual(
    buildControlNames({
      entry: path.join(root, 'index.ts'),
      dependency: () => undefined,
      readSource: (file) => tree[file],
    }),
    {
      Base: { web: ['id'] },
      Field: { web: ['id'] },
      'Form.Field': { web: ['id'] },
    },
  )
})
