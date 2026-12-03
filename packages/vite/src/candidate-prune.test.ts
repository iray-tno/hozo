// #2483: a production Web build drops the candidate rules that only package
// files its chunks did not keep could use, and renames the stylesheet for it.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { build } from 'vite'
import { buildPackageManifest, serializeManifest } from '../../compiler/src/manifest.ts'
import { pruneDeadClassRules } from './candidate-prune.ts'
import { hozo } from './index.ts'

const dead = new Set(['gap-9', 'hover:gap-9', 'w-1/2'])

test('a rule goes when every selector needs a dead class, and nothing else moves', () => {
  const css = '.a{x:1}.gap-9:where(.o):not(n){gap:9}.hover\\:gap-9:hover{gap:9}.b{y:2}.w-1\\/2{w:1}'
  const out = pruneDeadClassRules(css, dead)
  assert.equal(out.css, '.a{x:1}.b{y:2}')
  assert.equal(out.removed, 3)
})

test('a selector list keeps the selectors that can still match', () => {
  assert.equal(pruneDeadClassRules('.gap-9,.a{x:1}', dead).css, '.a{x:1}')
})

test('a class inside a pseudo-class argument or an attribute does not decide the selector', () => {
  const css = '.a:not(.gap-9){x:1}:is(.gap-9,.b){y:2}[data-x=".gap-9"]{z:3}'
  assert.deepEqual(pruneDeadClassRules(css, dead), { css, removed: 0 })
})

test('a group at-rule emptied by pruning goes, its other rules and other at-rules stay', () => {
  const css =
    '@media (min-width:1px){.gap-9{gap:9}}@media print{.gap-9{gap:9}.a{x:1}}' +
    '@keyframes spin{to{rotate:1turn}}@layer base{}@layer x{.gap-9{gap:9}}@import "y.css";'
  assert.equal(
    pruneDeadClassRules(css, dead).css,
    '@media print{.a{x:1}}@keyframes spin{to{rotate:1turn}}@layer base{}@layer x{}@import "y.css";',
  )
})

test('escapes, strings and comments are read as CSS reads them', () => {
  // `\67 ap-9` is `gap-9` with its first letter as a hex escape.
  const css = '/* .gap-9{} */.\\67 ap-9{gap:9}.a::after{content:"}.gap-9{"}'
  assert.equal(pruneDeadClassRules(css, dead).css, '/* .gap-9{} */.a::after{content:"}.gap-9{"}')
})

// JSX, so the entry is compiled and imports the candidate stylesheet.
const entry = (imports: string, values: string) =>
  `${imports}\nimport { View } from '@hozo/core'\n` +
  `export const App = () => <View className="p-4">{[${values}]}</View>\n`

function fixture(t) {
  const root = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'hozo-vite-prune-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const kit = path.join(root, 'node_modules', 'kit')
  mkdirSync(path.join(kit, 'src'), { recursive: true })
  const sources = {
    'src/index.tsx': "export { Used } from './used.tsx'\nexport { Unused } from './unused.tsx'\n",
    'src/used.tsx': 'export const Used = () => "gap-7"\n',
    'src/unused.tsx': 'export const Unused = () => "gap-9"\n',
  }
  for (const [file, source] of Object.entries(sources)) writeFileSync(path.join(kit, file), source)
  writeFileSync(
    path.join(kit, 'hozo.manifest.json'),
    serializeManifest(
      buildPackageManifest(
        { version: 1, textForwarding: {} },
        {
          exports: [],
          owners: null,
          helpers: [],
          compiledByConsumer: true,
          sources: Object.entries(sources).map(([file, source]) => ({ file, source })),
        },
      ),
    ),
  )
  writeFileSync(
    path.join(kit, 'package.json'),
    JSON.stringify({
      name: 'kit',
      type: 'module',
      sideEffects: false,
      main: 'src/index.tsx',
      hozo: { manifest: './hozo.manifest.json' },
    }),
  )
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ dependencies: { kit: '1' } }))
  writeFileSync(path.join(root, 'entry.tsx'), entry("import { Used } from 'kit'", 'Used()'))
  writeFileSync(path.join(root, 'tokens.css'), '@theme {--spacing:.25rem;} @tailwind utilities;')
  return root
}

async function production(root: string, mode = 'production') {
  const result = await build({
    root,
    mode,
    configFile: false,
    logLevel: 'silent',
    plugins: [hozo({ root, css: 'tokens.css' })],
    build: {
      write: false,
      minify: false,
      cssCodeSplit: true,
      lib: { entry: path.join(root, 'entry.tsx'), formats: ['es'], fileName: 'entry' },
      rolldownOptions: {
        external: ['react/jsx-runtime', '@hozo/core'],
        output: { assetFileNames: '[name]-[hash][extname]' },
      },
    },
  })
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((item) =>
    'output' in item ? item.output : [],
  )
  const css = outputs.filter((item) => item.type === 'asset' && item.fileName.endsWith('.css'))
  const chunks = outputs.filter((item) => item.type === 'chunk')
  return { css, chunks }
}

test('the build keeps the classes of the package files it rendered, and drops the others', async (t) => {
  const root = fixture(t)
  const { css, chunks } = await production(root)
  assert.equal(css.length, 1)
  const sheet = String(css[0]!.source)
  assert.match(sheet, /\.gap-7/)
  assert.doesNotMatch(sheet, /\.gap-9/)
  // Named for what it holds now, and every chunk that imports it says so.
  for (const chunk of chunks)
    for (const name of chunk.viteMetadata?.importedCss ?? []) assert.equal(name, css[0]!.fileName)
})

test('a class another rendered module holds is kept, though only an unrendered file wrote it', async (t) => {
  const root = fixture(t)
  // Not scanned for candidates (no manifest, not the project's), but its
  // string can still reach a className at run time.
  const other = path.join(root, 'node_modules', 'other')
  mkdirSync(other, { recursive: true })
  writeFileSync(
    path.join(other, 'package.json'),
    JSON.stringify({ name: 'other', main: 'index.js' }),
  )
  writeFileSync(path.join(other, 'index.js'), "export const label = 'gap-9'\n")
  writeFileSync(
    path.join(root, 'entry.tsx'),
    entry("import { Used } from 'kit'\nimport { label } from 'other'", 'Used(), label'),
  )
  const { css } = await production(root)
  assert.match(String(css[0]!.source), /\.gap-9/)
})

test('the stylesheet is renamed when what it holds changes, though the candidates did not', async (t) => {
  const root = fixture(t)
  const before = (await production(root)).css[0]!.fileName
  // The unused component is now rendered: same candidate universe, so the
  // unpruned sheet is the same, but the pruned one is not.
  writeFileSync(
    path.join(root, 'entry.tsx'),
    entry("import { Used, Unused } from 'kit'", 'Used(), Unused()'),
  )
  const after = await production(root)
  assert.match(String(after.css[0]!.source), /\.gap-9/)
  assert.notEqual(after.css[0]!.fileName, before)
})

test('a component reached only through a lazy import counts as rendered', async (t) => {
  const root = fixture(t)
  writeFileSync(path.join(root, 'later.tsx'), "export { Unused } from 'kit'\n")
  writeFileSync(
    path.join(root, 'entry.tsx'),
    entry("import { Used } from 'kit'", "Used(), import('./later.tsx')"),
  )
  const { css, chunks } = await production(root)
  assert.ok(chunks.length > 1, 'the lazy import is a chunk of its own')
  assert.match(css.map((asset) => String(asset.source)).join('\n'), /\.gap-9/)
})
