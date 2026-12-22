import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { analyzeModule, prepareAnalysisProject } from './analysis.ts'

const tab = `import {Pressable} from 'react-native'
  // 🌱
  const Pill = () => {return (<Pressable accessibilityRole="tab" />)}
  export default Pill`
const caller = `import {ScrollView, View} from 'react-native'
  import T from './Pill'
  export const Tabs = () => <ScrollView accessibilityRole="tablist">
    {items.map(x => (<View><T /></View>))}
  </ScrollView>`

async function run(
  t: test.TestContext,
  files: Record<string, string>,
  source = tab,
  platform: 'ios' | 'android' = 'android',
) {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-aria-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const authoredSources = Object.entries({ 'Pill.tsx': source, ...files }).map(
    ([file, source]) => ({ file: path.join(root, file), source }),
  )
  const project = await prepareAnalysisProject({ root, authoredSources }, async () => ({
    css: { status: 'absent', reason: 'fixture' },
    theme: { status: 'absent', reason: 'fixture' },
    stylesheets: [],
  }))
  const result = analyzeModule(source, {
    root,
    file: path.join(root, 'Pill.tsx'),
    compiler: project.compiler,
    targets: ['web', 'native'],
    nativePlatform: platform,
    ariaContextAnalysis: project.ariaContextAnalysis,
  })
  assert.equal(result.targets.web?.status, 'completed')
  assert.equal(result.targets.native?.status, 'completed')
  return result.findings.filter((f) => f.code === 'ARIA_INCOMPLETE_PATTERN')
}

test('only direct observed callers can supply a required ancestor', async (t) => {
  const good = { 'Tabs.tsx': caller }
  assert.deepEqual(await run(t, good), [])
  for (const files of [
    {},
    { 'Tabs.tsx': caller.replace('tablist', 'list') },
    { ...good, 'Bad.tsx': "import T from './Pill'; export const bad = <T />" },
    { ...good, 'barrel.ts': "export {default} from './Pill'" },
    { ...good, 'Escape.ts': "import T from './Pill'; register(T)" },
    { ...good, 'Pill.jsx': tab },
    {
      'Explicit.tsx': caller.replace('./Pill', './Pill.tsx'),
      'Pill.jsx': tab,
      'Bad.tsx': "import T from './Pill'; export const bad = <T />",
    },
    { ...good, 'More.tsx': "import * as UI from './Pill'; export const bad = <UI.default />" },
    { 'Tabs.tsx': caller.replace('react-native', 'unknown') },
    { 'Tabs.tsx': caller.replace('"tablist"', '{dynamic}') },
  ]) {
    assert.deepEqual(
      (await run(t, files)).map((f) => f.backend),
      ['web', 'native'],
      JSON.stringify(files),
    )
  }
})

test('caller evidence follows platform resolution and platform-specific importers', async (t) => {
  assert.deepEqual(
    (await run(t, { 'Tabs.tsx': caller, 'Pill.web.tsx': tab })).map((f) => f.backend),
    ['web'],
  )
  assert.deepEqual(
    (await run(t, { 'Tabs.ios.tsx': caller })).map((f) => f.backend),
    ['web', 'native'],
  )
  assert.deepEqual(
    (await run(t, { 'Tabs.ios.tsx': caller }, tab, 'ios')).map((f) => f.backend),
    ['web'],
  )
})

test('keep required properties and owned roles at the identical root span', async (t) => {
  for (const [role, owner, missing] of [
    ['menuitemcheckbox', 'menu', 'aria-checked'],
    ['row', 'table', 'cell'],
  ] as const) {
    const named = `import {View} from 'react-native'; export const Pill = () => <View role="${role}" />`
    const findings = await run(
      t,
      { 'Tabs.tsx': caller.replace('import T', 'import {Pill as T}').replace('tablist', owner) },
      named,
    )
    assert.deepEqual(
      findings.map((f) => f.backend),
      ['web', 'native'],
    )
    for (const f of findings) assert.ok(f.message.includes(missing), f.message)
  }
})
