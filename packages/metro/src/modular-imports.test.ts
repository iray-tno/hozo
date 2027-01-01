import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { modularizeHozoImports } from './modular-imports.ts'

// A fixture project shaped like an installed Hozo: `@hozo/core` re-exports
// `@hozo/patterns` by name and `@hozo/semantics` with `*`, and the patterns
// barrel re-exports its modules under the names the facade uses.
const root = mkdtempSync(path.join(tmpdir(), 'hozo-modular-'))
after(() => rmSync(root, { recursive: true, force: true }))

function pkg(name: string, files: Record<string, string>) {
  const dir = path.join(root, 'node_modules', ...name.split('/'))
  mkdirSync(path.join(dir, 'dist'), { recursive: true })
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name,
      exports: {
        '.': { 'react-native': { default: './dist/index.native.js' }, default: './dist/index.js' },
      },
    }),
  )
  for (const [file, text] of Object.entries(files))
    writeFileSync(path.join(dir, 'dist', file), text)
}

pkg('@hozo/core', {
  'index.native.js': [
    "export { Dialog, HozoChip as Chip, HozoChip } from '@hozo/patterns';",
    "export * from '@hozo/semantics';",
    "export { Mystery } from 'some-other-package';",
  ].join('\n'),
})
pkg('@hozo/patterns', {
  'index.native.js': [
    "export { Dialog } from './dialog.native.js';",
    "export { HozoChip as Chip, HozoChip, } from './chip.native.js';",
  ].join('\n'),
  'dialog.native.js': 'export function Dialog() {}',
  'chip.native.js': 'export function HozoChip() {}',
})
pkg('@hozo/semantics', {
  'index.native.js': [
    'export function Main() {}',
    "export { HozoTable as Table } from './table.native.js';",
    'const Local = 1;',
    'export { Local as Aliased };',
  ].join('\n'),
  'table.native.js': 'export function HozoTable() {}',
})

const app = path.join(root, 'src', 'App.tsx')
const rewrite = (code: string) => modularizeHozoImports(code, app)

test('a name re-exported through two barrels is imported from the module that declares it', () => {
  const out = rewrite("import { Dialog, Chip } from '@hozo/core'\nexport default Dialog\n")
  assert.match(
    out,
    /^import \{ Dialog \} from "\.\.\/node_modules\/@hozo\/patterns\/dist\/dialog\.native\.js"$/m,
    out,
  )
  assert.match(
    out,
    /^import \{ HozoChip as Chip \} from "\.\.\/node_modules\/@hozo\/patterns\/dist\/chip\.native\.js"$/m,
    out,
  )
  assert.doesNotMatch(out, /from '@hozo\/core'/, out)
})

test('names reached through `export *`, defined in a barrel, or exported from a local binding are followed', () => {
  const out = rewrite("import { Main, Table, Aliased as Thing } from '@hozo/core'\n")
  assert.match(
    out,
    /import \{ Main, Aliased as Thing \} from "\.\.\/node_modules\/@hozo\/semantics\/dist\/index\.native\.js"/,
    out,
  )
  assert.match(
    out,
    /import \{ HozoTable as Table \} from "\.\.\/node_modules\/@hozo\/semantics\/dist\/table\.native\.js"/,
    out,
  )
})

test('what cannot be followed stays on the barrel, and types are left alone', () => {
  const out = rewrite("import { Dialog, Mystery, Nowhere, type DialogProps } from '@hozo/core'\n")
  assert.match(
    out,
    /import \{ Dialog \} from "\.\.\/node_modules\/@hozo\/patterns\/dist\/dialog\.native\.js"/,
    out,
  )
  assert.match(out, /import \{ Mystery, Nowhere, type DialogProps \} from '@hozo\/core'/, out)
})

test('a barrel behind a subpath is followed through its own export', () => {
  const dir = path.join(root, 'node_modules', '@hozo', 'behaviors')
  mkdirSync(path.join(dir, 'dist'), { recursive: true })
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      exports: { '.': './dist/index.js', './native': { default: './dist/native.js' } },
    }),
  )
  writeFileSync(path.join(dir, 'dist', 'index.js'), "export { setMover } from './wrong.js'\n")
  writeFileSync(path.join(dir, 'dist', 'native.js'), "export { setMover } from './focus.js'\n")
  writeFileSync(path.join(dir, 'dist', 'focus.js'), 'export function setMover() {}\n')
  const out = rewrite("import { setMover } from '@hozo/behaviors/native'\nsetMover()\n")
  assert.match(out, /behaviors\/dist\/focus\.js/)
  assert.doesNotMatch(out, /behaviors\/native'/)
})

test('a file with no Hozo barrel import is returned untouched', () => {
  const code =
    "import { View } from 'react-native'\nimport { HozoFlatList } from '@hozo/core/generated/flat-list'\n"
  assert.equal(rewrite(code), code)
})

test('a namespace import is left on the barrel', () => {
  const code = "import * as Hozo from '@hozo/core'\n"
  assert.equal(rewrite(code), code)
})

test('prose import examples stay intact and real imports on the same line are split', () => {
  const examples = [
    "// Example: `import { Main } from '@hozo/core'` uses the facade.",
    '/*',
    "import { Main } from '@hozo/core'",
    '*/',
    'const template = `',
    "import { Main } from '@hozo/core'",
    '`',
    '',
  ].join('\n')
  const out = rewrite(
    `${examples}import {View} from 'react-native';import { Table } from '@hozo/core'\n`,
  )
  assert.ok(out.startsWith(examples), out)
  assert.match(out, /import \{ HozoTable as Table \} from ".*table\.native\.js"/)
})

// Shaped like `@hozo/engine`: the Native entry re-exports the Web one with
// `*` and overrides the names whose Web implementation touches the DOM.
pkg('@hozo/engine', {
  'index.native.js': [
    "export { hozoDomStyle } from './dom-style.native.js';",
    "export * from './index.js';",
  ].join('\n'),
  'index.js': [
    "export { blendColor } from './color-transition.js';",
    "export { hozoDomStyle } from './dom-style.js';",
  ].join('\n'),
  'color-transition.js': 'export function blendColor() {}',
  'dom-style.js': 'export function hozoDomStyle() {}',
  'dom-style.native.js': 'export function hozoDomStyle() {}',
})

test("another Hozo package's import from the engine entry skips the DOM half", () => {
  const primitive = path.join(root, 'node_modules', '@hozo', 'primitives', 'dist', 'a.native.js')
  const out = modularizeHozoImports(
    "import { blendColor, hozoDomStyle } from '@hozo/engine';\nimport { hozoPreflight } from '@hozo/engine/project';\n",
    primitive,
  )
  assert.match(
    out,
    /import \{ blendColor \} from "\.\.\/\.\.\/engine\/dist\/color-transition\.js"/,
    out,
  )
  // The Native entry's own export wins over the one `*` would bring in.
  assert.match(
    out,
    /import \{ hozoDomStyle \} from "\.\.\/\.\.\/engine\/dist\/dom-style\.native\.js"/,
    out,
  )
  assert.match(out, /import \{ hozoPreflight \} from '@hozo\/engine\/project'/, out)
})

// `@hozo/ui` ships its source: `exports` names `./src/index.ts`, with no
// `react-native` condition, and the leaves are `.tsx`. Its entry only
// re-exports, so without the rewrite one `Button` loaded every component.
const uiDir = path.join(root, 'node_modules', '@hozo', 'ui')
mkdirSync(path.join(uiDir, 'src'), { recursive: true })
writeFileSync(
  path.join(uiDir, 'package.json'),
  JSON.stringify({ name: '@hozo/ui', exports: { '.': './src/index.ts' } }),
)
writeFileSync(
  path.join(uiDir, 'src', 'index.ts'),
  [
    'export {',
    '  HozoButton as Button,',
    '  HozoButton,',
    '  type HozoButtonProps as ButtonProps,',
    "} from './button.tsx'",
    "export { Card } from './card.tsx'",
    "export { HozoBadge as Badge } from './status.tsx'",
  ].join('\n'),
)
writeFileSync(path.join(uiDir, 'src', 'button.tsx'), 'export function HozoButton() {}')
writeFileSync(path.join(uiDir, 'src', 'card.tsx'), 'export function Card() {}')
writeFileSync(
  path.join(uiDir, 'src', 'status.tsx'),
  'function StyledBadge() {}\nexport { StyledBadge as Badge, StyledBadge as HozoBadge }\n',
)

test('a source-distributed @hozo/ui import goes to the component that defines it', () => {
  const out = rewrite("import { Button, type ButtonProps } from '@hozo/ui'\n")
  assert.match(
    out,
    /^import \{ HozoButton as Button \} from "\.\.\/node_modules\/@hozo\/ui\/src\/button\.tsx"$/m,
    out,
  )
  assert.match(out, /^import \{ type ButtonProps \} from '@hozo\/ui'$/m, out)
  assert.doesNotMatch(out, /card\.tsx/, out)
})

test('a UI leaf that only exports aliases is imported by its public name', () => {
  // The dashboard rendered undefined in Metro even though bundling succeeded:
  // StyledBadge is local to the leaf, not an importable binding.
  const out = rewrite("import { Badge as Status } from '@hozo/ui'\n")
  assert.match(
    out,
    /^import \{ HozoBadge as Status \} from "\.\.\/node_modules\/@hozo\/ui\/src\/status\.tsx"$/m,
    out,
  )
  assert.doesNotMatch(out, /StyledBadge|from '@hozo\/ui'/, out)
})

// `@hozo/charts` makes each group of charts in a module of its own, from a
// kit bound to the Native box, and its entry only re-exports them: one
// `LineChart` from the entry loaded every chart kind's layout (#2482).
pkg('@hozo/charts', {
  'index.native.js': [
    "export { AreaChart, BarChart, ComposedChart, LineChart } from './chart-cartesian.native.js';",
    "export { DonutChart, PieChart } from './chart-pie.native.js';",
  ].join('\n'),
  'chart-cartesian.native.js': [
    "import { lineChart } from './cartesian-charts.js';",
    "import { kit } from './chart-kit.native.js';",
    'export const LineChart = lineChart(kit);',
  ].join('\n'),
  'chart-pie.native.js': 'export const PieChart = pieChart(kit);',
})

test('a @hozo/charts import goes to the module that makes that chart', () => {
  const out = rewrite("import { LineChart } from '@hozo/charts'\n")
  assert.match(
    out,
    /^import \{ LineChart \} from "\.\.\/node_modules\/@hozo\/charts\/dist\/chart-cartesian\.native\.js"$/m,
    out,
  )
  assert.doesNotMatch(out, /chart-pie/, out)
})

// `@hozo/svg`'s entry registers the Skia filter renderer; the module that
// defines the elements does not reach Skia (#2503).
pkg('@hozo/svg', {
  'index.native.js': [
    "import { registerSkiaFilteredSvg } from './skia-registry.native.js';",
    "import { SkiaFilteredSvg } from './skia-svg.native.js';",
    'registerSkiaFilteredSvg(SkiaFilteredSvg);',
    "export { Icon } from './icon.native.js';",
    "export * from './svg.native.js';",
  ].join('\n'),
  'svg.native.js': ['export const Rect = 1;', 'export const Svg = 2;'].join('\n'),
  'icon.native.js': 'export function Icon() {}',
})

test('a file that only draws gets the @hozo/svg elements without the Skia entry', () => {
  const out = rewrite("import { Rect, Svg } from '@hozo/svg'\n")
  assert.match(
    out,
    /^import \{ Rect, Svg \} from "\.\.\/node_modules\/@hozo\/svg\/dist\/svg\.native\.js"$/m,
    out,
  )
  assert.doesNotMatch(out, /from '@hozo\/svg'/, out)
})

test('a file that names a Skia-drawn filter keeps @hozo/svg on the entry that registers it', () => {
  for (const code of [
    "import { Svg } from '@hozo/svg'\nconst f = <Svg.FeTurbulence baseFrequency={0.1} />\n",
    "import { FeTurbulence, Svg } from '@hozo/svg'\n",
    "import { Svg } from '@hozo/svg'\nconst S = Svg\nconst f = <S.FeFuncR type='linear' />\n",
  ]) {
    const out = rewrite(code)
    assert.match(out, /^import \{ [^}]*Svg[^}]* \} from '@hozo\/svg'$/m, out)
    assert.doesNotMatch(out, /svg\.native\.js/, out)
  }
  // Only for @hozo/svg: the same file's other barrels are still split.
  const mixed = rewrite(
    "import { Dialog } from '@hozo/core'\nimport { Svg } from '@hozo/svg'\n<Svg.FeTile />\n",
  )
  assert.match(mixed, /dialog\.native\.js/, mixed)
})

test('the filter names Metro looks for are the ones @hozo/svg draws with Skia', async () => {
  const { HOZO_SKIA_FILTER_NAMES } = await import('../../svg/src/filter-elements.ts')
  const { SKIA_FILTER_NAME } = await import('./modular-imports.ts')
  for (const name of HOZO_SKIA_FILTER_NAMES) assert.match(name, SKIA_FILTER_NAME, name)
  // The ones react-native-svg draws itself do not load Skia.
  for (const name of ['FeGaussianBlur', 'FeDropShadow', 'FeOffset', 'FeColorMatrix', 'FeBlend'])
    assert.doesNotMatch(name, SKIA_FILTER_NAME, name)
  assert.equal(HOZO_SKIA_FILTER_NAMES.length, 16)
})
