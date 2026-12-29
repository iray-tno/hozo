// The corpus uses the project's real Tailwind theme. Checked floor pairs,
// unknown text nodes and warning counts are separate; zero warnings alone
// cannot certify a component library's contrast.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCompiler } from '../packages/compiler/src/index.ts'
import { DEFAULT_PRIMITIVE_SOURCES } from '../packages/compiler/src/sources.ts'
import { loadTheme } from '../packages/tailwind/src/theme.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const dir = path.join(root, 'artifacts/static-contrast')
mkdirSync(dir, { recursive: true })
const cssPath = path.join(root, 'examples/storybook-demo/src/index.css')
const theme = await loadTheme(readFileSync(cssPath, 'utf8'), path.dirname(cssPath))
const compiler = createCompiler(theme)
const files = [
  ['ui', 'packages/ui/src'],
  ['stories', 'examples/storybook-demo/src'],
  ['showcase', 'examples/showcase/src'],
].flatMap(([group, directory]) =>
  readdirSync(path.join(root, directory), { recursive: true })
    .filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
    .map((file) => ({ group, path: path.join(root, directory, file) })),
)
const controls = {
  unreadable: '<Text className="bg-[#fff] text-[#fff]">Read me</Text>',
  readable: '<Text className="bg-[#fff] text-[#000]">Read me</Text>',
  inherited: '<View className="bg-[#000]"><Text className="text-[#000]">Read me</Text></View>',
  themed: '<Text className="bg-hozo-text-body text-hozo-text-body">Read me</Text>',
  selected: '<Text className="bg-[#fff] text-[#000] data-[selected]:bg-[#000]">Read me</Text>',
  opaque: '<Wrapper><Text className="bg-[#fff] text-[#fff]">Read me</Text></Wrapper>',
}
for (const [name, jsx] of Object.entries(controls)) {
  const file = path.join(dir, `${name}.tsx`)
  writeFileSync(file, `import { Text, View } from '@hozo/core'; export const Demo = () => ${jsx}`)
  files.push({ group: 'controls', path: file })
}
const input = path.join(dir, 'input.json')
writeFileSync(input, JSON.stringify({ theme, sources: DEFAULT_PRIMITIVE_SOURCES, files }))
const audit = spawnSync(
  'cargo',
  ['run', '--quiet', '-p', 'hozo_parser', '--example', 'static_contrast_audit', '--', input],
  {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, CARGO_BUILD_JOBS: '1', RAYON_NUM_THREADS: '1' },
  },
)
if (audit.status !== 0) throw new Error(audit.stderr || String(audit.error))
const results = JSON.parse(audit.stdout)
for (const result of results) {
  const source = readFileSync(result.file, 'utf8')
  for (const [target, components] of [
    ['web', compiler.compile(source)],
    ['native', compiler.compileNative(source)],
  ]) {
    const actual = components
      .flatMap((c) => c.diagnostics)
      .filter((d) => d.code === 'LOW_CONTRAST_TEXT_ON_SURFACE')
    assert.equal(
      actual.length,
      result[target].diagnostics.length,
      `${target}: audit diverged from compile: ${result.file}`,
    )
  }
}
const groups = {}
for (const result of results) {
  const group = (groups[result.group] ??= {
    files: 0,
    web: { checked: 0, unknown: 0, warnings: 0, unknownReasons: {} },
    native: { checked: 0, unknown: 0, warnings: 0, unknownReasons: {} },
  })
  group.files++
  for (const target of ['web', 'native']) {
    group[target].checked += result[target].checked
    group[target].unknown += result[target].unknown
    group[target].warnings += result[target].diagnostics.length
    const reasons = group[target].unknownReasons
    for (const [reason, count] of Object.entries(result[target].unknownReasons)) {
      reasons[reason] = (reasons[reason] ?? 0) + count
    }
  }
}
for (const target of ['web', 'native']) {
  for (const [name, group] of Object.entries(groups)) {
    const { unknown, unknownReasons } = group[target]
    assert.equal(
      Object.values(unknownReasons).reduce((sum, n) => sum + n, 0),
      unknown,
      `${name} ${target}: expected one reason per unknown node`,
    )
  }
  const control = (name) => results.find((r) => r.file === path.join(dir, `${name}.tsx`))[target]
  const warnings = { unreadable: 1, readable: 0, inherited: 1, themed: 2 }
  for (const [name, count] of Object.entries(warnings)) {
    const result = control(name)
    assert.equal(result.checked, 1)
    assert.equal(result.unknown, 0)
    assert.equal(result.diagnostics.length, count, `${target}: ${name}`)
  }
  for (const [name, reason] of Object.entries({
    selected: 'conditional-color',
    opaque: 'opaque-root',
  })) {
    const result = control(name)
    assert.equal(result.checked, 0)
    assert.deepEqual(result.unknownReasons, { [reason]: 1 })
    assert.equal(result.diagnostics.length, 0)
  }
}
const report = { schemaVersion: 2, threshold: '3:1 floor only', groups, results }
writeFileSync(path.join(dir, 'result.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(groups, null, 2))
