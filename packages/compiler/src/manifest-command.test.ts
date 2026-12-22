import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { createCompiler } from './index.ts'
import { dependencyControlNames } from './manifest.ts'
import { type ManifestCliIO, runManifestCli } from './manifest-command.ts'
import { parseOwnerPackageShadow } from './owner-package.ts'

function capture() {
  const out = { log: [] as string[], error: [] as string[] }
  const io: ManifestCliIO = {
    log: (message) => out.log.push(message),
    error: (message) => out.error.push(message),
  }
  return { out, io }
}

// RFC 011 §3: `1` is a stale manifest under --check (fix the code), `2` is
// a command that could not run (fix the invocation or the package).
test('`hozo manifest` exits 0 written or current, 1 stale, 2 could not run', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hozo-manifest-command-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(path.join(dir, 'pkg', 'src'), { recursive: true })
  writeFileSync(
    path.join(dir, 'pkg', 'src', 'index.tsx'),
    "import { Text } from '@hozo/core'\nexport const Label = () => <Text>Hi</Text>\n",
  )
  writeFileSync(
    path.join(dir, 'pkg', 'package.json'),
    JSON.stringify({ exports: { '.': './src/index.tsx' } }),
  )

  const stale = capture()
  assert.equal(runManifestCli(['pkg', '--check'], dir, stale.io), 1)
  assert.match(stale.out.error[0]!, /out of date\. Run: hozo manifest pkg$/)

  const written = capture()
  assert.equal(runManifestCli(['pkg'], dir, written.io), 0)
  assert.deepEqual(written.out.log, [`wrote ${path.join('pkg', 'hozo.manifest.json')}`])

  const current = capture()
  assert.equal(runManifestCli(['pkg', '--check'], dir, current.io), 0)
  assert.match(current.out.log[0]!, /is current$/)

  for (const [args, code] of [
    [['pkg', '--chek'], 'unknown-option'],
    [['pkg', '--entry'], 'missing-value'],
    [['pkg', 'other'], 'unexpected-argument'],
    [['missing'], 'invalid-package'],
  ] as const) {
    const failed = capture()
    assert.equal(runManifestCli(args, dir, failed.io), 2, args.join(' '))
    assert.match(failed.out.error[0]!, new RegExp(`^hozo manifest: .* \\[${code}\\]$`))
  }

  // The deprecated binary passes its own name, so its messages stay its own.
  const old = capture()
  assert.equal(runManifestCli(['--help'], dir, old.io, 'hozo-manifest'), 0)
  assert.match(old.out.log[0]!, /^Usage: hozo-manifest /)
})

// #2112: the public command could write only version 1, which gives an app
// no candidates from the package.
test('`hozo manifest --sources` writes version 2, with candidates from those files only', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hozo-manifest-command-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const pkg = path.join(dir, 'pkg')
  mkdirSync(path.join(pkg, 'src', 'nested'), { recursive: true })
  writeFileSync(
    path.join(pkg, 'src', 'index.tsx'),
    // A literal on a primitive compiles away; a class held as a string is
    // what a consumer's build needs a candidate for.
    "import { View } from '@hozo/core'\nconst tones = { a: 'gap-9 text-sm' }\n" +
      'export const Tag = ({ tone }) => <View className={tones[tone]} />\n' +
      "export { Note } from './nested/note'\n",
  )
  writeFileSync(
    path.join(pkg, 'src', 'nested', 'note.tsx'),
    "import { View } from '@hozo/core'\nconst pad = 'p-7'\nexport const Note = () => <View className={pad} />\n",
  )
  // Neither a test nor a declaration is the package's own styling.
  writeFileSync(path.join(pkg, 'src', 'index.test.tsx'), 'const x = "m-11"\n')
  writeFileSync(path.join(pkg, 'src', 'index.d.ts'), 'declare const y: "m-12"\n')
  writeFileSync(
    path.join(pkg, 'package.json'),
    JSON.stringify({ exports: { '.': './src/index.tsx' } }),
  )

  const written = capture()
  assert.equal(
    runManifestCli(
      ['pkg', '--sources', 'src/**/*.tsx', '--sources', 'src/**/*.ts', '--compiled-by-consumer'],
      dir,
      written.io,
    ),
    0,
    written.out.error.join('\n'),
  )
  const manifest = JSON.parse(readFileSync(path.join(pkg, 'hozo.manifest.json'), 'utf8'))
  assert.equal(manifest.version, 2)
  assert.equal(manifest.compiledByConsumer, true)
  assert.equal(manifest.owners, null)
  for (const name of ['gap-9', 'text-sm', 'p-7'])
    assert.ok(manifest.candidates.includes(name), name)
  for (const name of ['m-11', 'm-12']) assert.ok(!manifest.candidates.includes(name), name)
  // `exports` anchors what `textForwarding` keys on, and declares no owner.
  assert.deepEqual(
    manifest.exports,
    Object.keys(manifest.textForwarding).map((name) => ({ name, owners: [] })),
  )

  // --check compares the version 2 text, and the flags are part of it.
  const current = capture()
  assert.equal(
    runManifestCli(
      [
        'pkg',
        '--check',
        '--sources',
        'src/**/*.tsx',
        '--sources',
        'src/**/*.ts',
        '--compiled-by-consumer',
      ],
      dir,
      current.io,
    ),
    0,
  )
  const withoutSources = capture()
  assert.equal(runManifestCli(['pkg', '--check'], dir, withoutSources.io), 1)

  // Built output: the same command, said of the files that are published.
  mkdirSync(path.join(pkg, 'dist'))
  writeFileSync(path.join(pkg, 'dist', 'index.js'), 'export const cls = "rounded-3xl"\n')
  const compiled = capture()
  assert.equal(runManifestCli(['pkg', '--sources', 'dist/**/*.js'], dir, compiled.io), 0)
  const fromDist = JSON.parse(readFileSync(path.join(pkg, 'hozo.manifest.json'), 'utf8'))
  assert.equal(fromDist.compiledByConsumer, false)
  assert.deepEqual(fromDist.candidates, ['rounded-3xl'])

  for (const [args, code, message] of [
    [['pkg', '--compiled-by-consumer'], 'missing-sources', /needs --sources/],
    [['pkg', '--sources'], 'missing-value', /--sources requires a glob/],
    [['pkg', '--sources', 'lib/**/*.js'], 'invalid-package', /matched no files/],
  ] as const) {
    const failed = capture()
    assert.equal(runManifestCli(args, dir, failed.io), 2, args.join(' '))
    assert.match(failed.out.error[0]!, new RegExp(`\\[${code}\\]$`))
    assert.match(failed.out.error[0]!, message)
  }
})

// #2852: a wrapper outside @hozo/form gets the same diagnosis, whether its
// source shows what names the control or its package.json has to say.
test('`hozo manifest --sources` publishes control names, read or declared', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hozo-manifest-command-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const pkg = path.join(dir, 'node_modules', 'acme-fields')
  mkdirSync(path.join(pkg, 'src'), { recursive: true })
  const file = (name: string, text: string) => writeFileSync(path.join(pkg, 'src', name), text)
  file('index.ts', "export { Shown } from './shown'\nexport { Hooked } from './hooked'\n")
  file(
    'shown.tsx',
    `import { useId } from 'react'
export function Shown({ label, children }) {
  const id = useId()
  return <div><label htmlFor={id}>{label}</label>{children({ id })}</div>
}
`,
  )
  file(
    'shown.native.tsx',
    `import { useId } from 'react'
import { Text, View } from 'react-native'
export function Shown({ label, children }) {
  const labelId = useId()
  return <View><Text nativeID={labelId}>{label}</Text>{children({ accessibilityLabelledBy: labelId })}</View>
}
`,
  )
  // The props come out of a hook, so the file does not show the link.
  file(
    'hooked.tsx',
    `import { useField } from './use-field'
export function Hooked({ label, children }) {
  const { labelProps, control } = useField()
  return <div><label {...labelProps}>{label}</label>{children(control)}</div>
}
`,
  )
  const describe = (controlNames?: unknown) =>
    writeFileSync(
      path.join(pkg, 'package.json'),
      JSON.stringify({
        name: 'acme-fields',
        exports: { '.': './src/index.ts' },
        hozo: { manifest: './hozo.manifest.json', controlNames },
      }),
    )
  const args = [pkg, '--sources', 'src/**/*.tsx', '--compiled-by-consumer']
  const build = () => {
    const written = capture()
    assert.equal(runManifestCli(args, dir, written.io), 0, written.out.error.join('\n'))
    return JSON.parse(readFileSync(path.join(pkg, 'hozo.manifest.json'), 'utf8'))
  }

  const shown = { native: ['accessibilityLabelledBy'], web: ['id'] }
  describe()
  assert.deepEqual(build().controlNames, { Shown: shown })

  const hooked = { web: ['id'], native: ['aria-labelledby'] }
  describe({ Hooked: hooked })
  const manifest = build()
  assert.deepEqual(manifest.controlNames, { Hooked: hooked, Shown: shown })
  parseOwnerPackageShadow(JSON.stringify(manifest))

  // An app that installs it.
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ dependencies: { 'acme-fields': '*' } }),
  )
  const compiler = createCompiler()
  compiler.setControlNames(dependencyControlNames(dir).modules)
  const app = (tag: string, body: string) => `import { TextInput } from 'react-native'
import { ${tag} } from 'acme-fields'
export const Name = () => <${tag} label="Name">{${body}}</${tag}>
`
  const unnamed = (components: { diagnostics: { code: string; message: string }[] }[]) =>
    components
      .flatMap((component) => component.diagnostics)
      .filter((d) => d.code === 'A11Y_MISSING_ACCESSIBLE_NAME')
      .map((d) => d.message)
  for (const tag of ['Shown', 'Hooked']) {
    const idOnly = app(tag, '(control) => <TextInput nativeID={control.id} />')
    assert.deepEqual(unnamed(compiler.compile(idOnly)), [])
    assert.match(unnamed(compiler.compileNative(idOnly))[0] ?? '', /names its control on Native/)
    const ignored = app(tag, '() => <TextInput />')
    for (const components of [compiler.compile(ignored), compiler.compileNative(ignored)])
      assert.match(unnamed(components)[0] ?? '', /does not use the argument/)
  }

  // Said of an export, it replaces what was read of it.
  describe({ Shown: { web: ['inputId'] } })
  assert.deepEqual(build().controlNames, { Shown: { web: ['inputId'] } })

  for (const [declared, message] of [
    [['Hooked'], /hozo\.controlNames must be an object/],
    [{ Hooked: {} }, /hozo\.controlNames\.Hooked must be/],
    [{ Hooked: { ios: ['id'] } }, /hozo\.controlNames\.Hooked must be/],
    [{ Hooked: { web: [] } }, /hozo\.controlNames\.Hooked\.web must be one to eight/],
    [{ Hooked: { web: 'id' } }, /hozo\.controlNames\.Hooked\.web must be one to eight/],
    // A misspelt export would sit in the manifest and change nothing.
    [{ Hoked: hooked }, /hozo\.controlNames\.Hoked names no export of src\/index\.ts /],
  ] as const) {
    describe(declared)
    const failed = capture()
    assert.equal(runManifestCli(args, dir, failed.io), 2)
    assert.match(failed.out.error[0]!, message)
  }
  // Version 1 cannot hold them, and dropping them would read as done.
  describe({ Hooked: hooked })
  const versionOne = capture()
  assert.equal(runManifestCli([pkg], dir, versionOne.io), 2)
  assert.match(versionOne.out.error[0]!, /needs --sources/)
})

// #2852: `<Acme.Field>` through a namespace import, and `<Form.Field>` for
// a compound component's static, read from the source.
test('control names reach a member tag, through a namespace or a static', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hozo-manifest-command-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const pkg = path.join(dir, 'node_modules', 'acme-form')
  mkdirSync(path.join(pkg, 'src'), { recursive: true })
  writeFileSync(
    path.join(pkg, 'src', 'index.tsx'),
    `import { useId } from 'react'
export function Field({ label, children }) {
  const id = useId()
  return <div><label htmlFor={id}>{label}</label>{children({ id })}</div>
}
export function Form({ children }) { return <form>{children}</form> }
Form.Field = Field
`,
  )
  const describe = (controlNames: unknown) =>
    writeFileSync(
      path.join(pkg, 'package.json'),
      JSON.stringify({
        name: 'acme-form',
        exports: { '.': './src/index.tsx' },
        hozo: { manifest: './hozo.manifest.json', controlNames },
      }),
    )
  const args = [pkg, '--sources', 'src/**/*.tsx', '--compiled-by-consumer']
  describe(undefined)
  const written = capture()
  assert.equal(runManifestCli(args, dir, written.io), 0, written.out.error.join('\n'))
  const manifest = JSON.parse(readFileSync(path.join(pkg, 'hozo.manifest.json'), 'utf8'))
  assert.deepEqual(manifest.controlNames, {
    Field: { web: ['id'] },
    'Form.Field': { web: ['id'] },
  })
  // The static belongs to the export `Form`; there is no export `Form.Field`.
  assert.deepEqual(manifest.exports.map((entry: { name: string }) => entry.name).sort(), [
    'Field',
    'Form',
  ])
  parseOwnerPackageShadow(JSON.stringify(manifest))

  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ dependencies: { 'acme-form': '*' } }),
  )
  const compiler = createCompiler()
  compiler.setControlNames(dependencyControlNames(dir).modules)
  const unnamed = (source: string) =>
    compiler
      .compile(source)
      .flatMap((component) => component.diagnostics)
      .filter((d) => d.code === 'A11Y_MISSING_ACCESSIBLE_NAME')
      .map((d) => d.message)
  for (const [imports, tag] of [
    ["import * as Acme from 'acme-form'", 'Acme.Field'],
    ["import { Form } from 'acme-form'", 'Form.Field'],
    ["import { Form as F } from 'acme-form'", 'F.Field'],
  ] as const) {
    const app = (body: string) => `import { TextInput } from 'react-native'
${imports}
export const Name = () => <${tag} label="Name">{${body}}</${tag}>
`
    assert.deepEqual(unnamed(app('(control) => <TextInput nativeID={control.id} />')), [], tag)
    assert.match(unnamed(app('() => <TextInput />'))[0] ?? '', /does not use the argument/, tag)
  }

  for (const [declared, message] of [
    [{ 'Frm.Field': { web: ['id'] } }, /hozo\.controlNames\.Frm\.Field names no export/],
    [{ 'Form.': { web: ['id'] } }, /the key "Form\." in hozo\.controlNames must be/],
  ] as const) {
    describe(declared)
    const failed = capture()
    assert.equal(runManifestCli(args, dir, failed.io), 2)
    assert.match(failed.out.error[0]!, message)
  }
})

// `export * as UI`: both channels list `UI.Field` under the export `UI`.
test('`hozo manifest --sources` publishes a module exported whole', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hozo-manifest-command-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(path.join(dir, 'src'))
  const file = (name: string, text: string) => writeFileSync(path.join(dir, 'src', name), text)
  file('index.ts', "export * as UI from './ui'\n")
  file(
    'ui.tsx',
    `import { Pressable } from '@hozo/core'
export function Button({ children, ...rest }) {
  return <Pressable {...rest} className="text-white">{children}</Pressable>
}
export function Field({ children }) {
  const id = useId()
  return <><label htmlFor={id} />{children({ id })}</>
}
`,
  )
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name: 'acme-ui',
      exports: { '.': './src/index.ts' },
      hozo: { manifest: './hozo.manifest.json' },
    }),
  )
  const written = capture()
  assert.equal(
    runManifestCli(['.', '--sources', 'src/**/*.tsx', '--compiled-by-consumer'], dir, written.io),
    0,
    written.out.error.join('\n'),
  )
  const text = readFileSync(path.join(dir, 'hozo.manifest.json'), 'utf8')
  const manifest = JSON.parse(text)
  assert.deepEqual(manifest.controlNames, { 'UI.Field': { web: ['id'] } })
  assert.deepEqual(Object.keys(manifest.textForwarding), ['UI.Button'])
  assert.deepEqual(
    manifest.exports.map((entry: { name: string }) => entry.name),
    ['UI'],
  )
  parseOwnerPackageShadow(text)
})

// A directory exists but cannot be read, so its index has to be tried next.
test('`hozo manifest` follows a re-export from a directory', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hozo-manifest-command-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(path.join(dir, 'src', 'parts'), { recursive: true })
  writeFileSync(
    path.join(dir, 'src', 'index.ts'),
    "export * from './parts'\nexport { Field as Named } from './parts'\n",
  )
  writeFileSync(
    path.join(dir, 'src', 'parts', 'index.tsx'),
    `export function Field({ children }) {
  const id = useId()
  return <><label htmlFor={id} />{children({ id })}</>
}
`,
  )
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name: 'acme-parts',
      exports: { '.': './src/index.ts' },
      hozo: { manifest: './hozo.manifest.json' },
    }),
  )
  const written = capture()
  assert.equal(
    runManifestCli(['.', '--sources', 'src/**/*.tsx', '--compiled-by-consumer'], dir, written.io),
    0,
    written.out.error.join('\n'),
  )
  const manifest = JSON.parse(readFileSync(path.join(dir, 'hozo.manifest.json'), 'utf8'))
  assert.deepEqual(manifest.controlNames, { Field: { web: ['id'] }, Named: { web: ['id'] } })
})
