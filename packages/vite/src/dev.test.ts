// The dev-server half of the plugin, which nothing had ever run.
//
// Every example verifies a *build*: one pass, one theme load, one project
// scan, exit. Dev is a different program -- it stays up, the project
// changes underneath it, and the parts that handle that (`watchChange`,
// the per-transform rescan, the candidate-stylesheet invalidation) had no
// coverage at all. Code that only ever type-checks is the failure mode
// this repository keeps finding.
//
// A real `createServer`, not a mock: what is under test is the plugin's
// agreement with Vite, and a mock would be a copy of my belief about it.

import assert from 'node:assert/strict'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { createServer, type PluginOption, type ViteDevServer } from 'vite'

import { buildPackageManifest, serializeManifest } from '../../compiler/src/manifest.ts'
import { type HozoOptions, hozo } from './index.ts'

const roots: string[] = []
const servers: ViteDevServer[] = []

after(async () => {
  for (const server of servers) await server.close()
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function project(files: Record<string, string>): string {
  // Canonicalised, because Vite resolves its root before comparing paths
  // against it and `tmpdir()` does not hand back a canonical path on
  // either CI platform. On macOS `/tmp` is a symlink to `/private/tmp`;
  // on Windows the runner's home is `runneradmin`, long enough that the
  // temp path comes back as the 8.3 short name `RUNNER~1`. Either way
  // every file in the project was "not in cwd".
  //
  // `.native` rather than `realpathSync`, and that is the whole fix on
  // Windows: the JavaScript implementation follows symlinks, which
  // settles macOS, and leaves a short name short. Only the OS call
  // expands it.
  //
  // Neither shape occurs on a developer's machine, which is why a runner
  // was the first thing to see this.
  const root = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'hozo-dev-')))
  roots.push(root)
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
  return root
}

/**
 * Collects what the plugin says rather than what it emits.
 *
 * The server runs silent, so a `this.warn` would otherwise go nowhere and
 * a test could not tell a warning from its absence. Vite routes plugin
 * warnings through the logger, so replacing the logger is the whole of it.
 */
function collectWarnings() {
  const warnings: string[] = []
  const noop = () => {}
  return {
    warnings,
    logger: {
      info: noop,
      warn: (message: string) => warnings.push(message),
      warnOnce: (message: string) => warnings.push(message),
      error: noop,
      clearScreen: noop,
      hasErrorLogged: () => false,
      hasWarned: false,
    },
  }
}

async function serve(
  root: string,
  options: HozoOptions = {},
  aliases: Record<string, string> = {},
  extraPlugins: PluginOption[] = [],
  beforePlugins: PluginOption[] = [],
  customLogger?: ReturnType<typeof collectWarnings>['logger'],
) {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    // preTransformRequests off: by default Vite transforms a module's static
    // imports in the background as soon as the module is served, so a test
    // that asserts on what one request logged would race the files that
    // request imports (#2079).
    server: { middlewareMode: true, watch: null, preTransformRequests: false },
    // The temporary project has no node_modules of its own, so React's JSX
    // runtime and Hozo's generated runtime are resolved from this package's
    // dependencies. Vite's own JSX transform then runs exactly as it would
    // in a real project -- which
    // matters, because it is what reads the output Hozo produced.
    resolve: {
      alias: {
        'react/jsx-dev-runtime': createRequire(import.meta.url).resolve('react/jsx-dev-runtime'),
        'react/jsx-runtime': createRequire(import.meta.url).resolve('react/jsx-runtime'),
        ...generatedAliases(),
        react: createRequire(import.meta.url).resolve('react'),
        ...aliases,
      },
    },
    plugins: [...beforePlugins, hozo(options), ...extraPlugins],
    ...(customLogger ? { customLogger } : {}),
  })
  servers.push(server)
  return server
}

/**
 * What compiled output imports, resolved the way an application that
 * installed `@hozo/core` resolves it. Read off core's own `exports` rather
 * than listed, so a leaf added tomorrow is reachable here without an edit.
 */
function generatedAliases(): Record<string, string> {
  const require = createRequire(import.meta.url)
  const manifest = JSON.parse(readFileSync(require.resolve('@hozo/core/package.json'), 'utf8')) as {
    exports: Record<string, unknown>
  }
  return Object.fromEntries(
    Object.keys(manifest.exports)
      .filter((subpath) => subpath.startsWith('./generated/'))
      .map((subpath) => {
        const specifier = `@hozo/core${subpath.slice(1)}`
        return [specifier, require.resolve(specifier)]
      }),
  )
}

const candidates = (root: string) =>
  readFileSync(path.join(root, 'node_modules', '.hozo', 'candidates.css'), 'utf8')

const preflight = (root: string) =>
  readFileSync(path.join(root, 'node_modules', '.hozo', 'preflight.css'), 'utf8')

/**
 * A project with no Tailwind class anywhere, which is what a StyleX-only
 * codebase looks like to the scanner.
 *
 * Written without `stylex.create` only because `@stylexjs/stylex` is not
 * a dependency of this package and Vite resolves the import for real. What
 * is under test is the absence of candidates, and the two are identical
 * there.
 */
const NO_TAILWIND_APP = `import { View } from '@hozo/core'
export const App = () => <View style={{ padding: 16 }} />
`

test('unloweredReactNativeJsx: error stops a Vite transform that retains direct React Native JSX', async () => {
  const root = project({
    'App.tsx': `import { SectionList } from 'react-native'
export const App = () => <SectionList sections={sections} renderItem={renderItem} />
`,
  })
  const server = await serve(root, { unloweredReactNativeJsx: 'error' })

  await assert.rejects(server.transformRequest('/App.tsx'), /UNLOWERED_REACT_NATIVE_JSX/)
})

test('unloweredReactNativeJsx: warn does not fail the transform and emits a warning', async () => {
  const root = project({
    'App.tsx': `import { SectionList } from 'react-native'
export const App = () => <SectionList sections={sections} renderItem={renderItem} />
`,
    'rn-mock.js': 'export const SectionList = () => null\n',
  })
  const { warnings, logger } = collectWarnings()
  const server = await serve(
    root,
    { unloweredReactNativeJsx: 'warn' },
    { 'react-native': path.join(root, 'rn-mock.js') },
    [],
    [],
    logger,
  )

  const result = await server.transformRequest('/App.tsx')
  assert.ok(result)
  assert.ok(warnings.some((w) => w.includes('UNLOWERED_REACT_NATIVE_JSX')))
  assert.ok(warnings.some((w) => w.includes('SectionList')))
})

const ACCENT = "export const accent = () => 'bg-emerald-500'\n"

const APP = `import { View } from '@hozo/core'
import { accent } from './accent.ts'
export const App = () => <View className={accent()}><View className="p-4" /></View>
`

test('the dev server lowers a module on request', async () => {
  const root = project({
    'App.tsx': APP,
    'accent.ts': "export const accent = () => 'bg-emerald-500'\n",
  })
  const server = await serve(root)

  const result = await server.transformRequest('/App.tsx')
  assert.ok(result, 'the module was not transformed')
  assert.match(result.code, /hozo-view/, 'the View did not lower')
  assert.match(result.code, /App\.tsx\.hozo\.css/, 'the companion stylesheet was not imported')

  const companion = readFileSync(path.join(root, 'App.tsx.hozo.css'), 'utf8')
  assert.match(companion, /padding-top: 16px/)
})

test('editing an imported Tailwind stylesheet refreshes static and candidate CSS without a source edit or restart', async () => {
  const root = project({
    'global.css': '@import "tailwindcss"; @import "./tokens.css";',
    'tokens.css': '@theme { --spacing: 0.25rem; }',
    'classes.ts': `export const look = 'p-6'`,
    'App.tsx': `import {View} from '@hozo/core'; import {look} from './classes';
      export const App=()=> <View className={look}><View className="p-4" /></View>`,
  })
  const server = await serve(root)
  await server.transformRequest('/App.tsx')
  const companion = path.join(root, 'App.tsx.hozo.css')
  assert.match(readFileSync(companion, 'utf8'), /padding-top: 16px/)
  assert.match(candidates(root), /padding-top: 24px/)
  const plugin = server.config.plugins.find((entry) => entry.name === 'hozo')!
  const imported = path.join(root, 'tokens.css')
  writeFileSync(imported, '@theme { --spacing: 0.5rem; }')
  await plugin.watchChange.call({ warn: () => {}, addWatchFile: () => {} }, imported, {
    event: 'update',
  })
  await server.transformRequest('/App.tsx')
  assert.match(readFileSync(companion, 'utf8'), /padding-top: 32px/)
  assert.match(candidates(root), /padding-top: 48px/)
})

// Vite does not watch `node_modules`, so nothing told the server that the
// companion stylesheet it had already served was rewritten. Adding
// `@import "@hozo/ui/theme.css"` to a running project left every `@hozo/ui`
// component without its colours until a restart.
test('editing the theme reaches the stylesheet of an installed package that ships its source', async () => {
  const source = `import { View } from '@hozo/core'
    export const Kit = () => <View className="p-4" />`
  const root = project({
    'package.json': JSON.stringify({ dependencies: { kit: '1' } }),
    'global.css': '@import "tailwindcss"; @theme { --spacing: 0.25rem; }',
    'App.tsx': `import { Kit } from 'kit'; export const App = () => <Kit />`,
    'node_modules/kit/package.json': JSON.stringify({
      name: 'kit',
      type: 'module',
      main: 'src/index.tsx',
      hozo: { manifest: './hozo.manifest.json' },
    }),
    'node_modules/kit/src/index.tsx': source,
    'node_modules/kit/hozo.manifest.json': serializeManifest(
      buildPackageManifest(
        { version: 1, textForwarding: {} },
        {
          exports: [],
          owners: null,
          helpers: [],
          compiledByConsumer: true,
          sources: [{ file: 'src/index.tsx', source }],
        },
      ),
    ),
  })
  const core = createRequire(import.meta.url).resolve('@hozo/core')
  const server = await serve(root, {}, { '@hozo/core': core })
  const component = '/node_modules/kit/src/index.tsx'
  const served = async () => {
    await server.transformRequest(component)
    return (await server.transformRequest(`${component}.hozo.css`))?.code ?? ''
  }
  assert.match(await served(), /padding-top: 16px/)

  const plugin = server.config.plugins.find((entry) => entry.name === 'hozo')!
  const theme = path.join(root, 'global.css')
  writeFileSync(theme, '@import "tailwindcss"; @theme { --spacing: 0.5rem; }')
  await plugin.watchChange.call({ warn: () => {}, addWatchFile: () => {} }, theme, {
    event: 'update',
  })
  assert.match(await served(), /padding-top: 32px/)
})

test('creating and deleting a higher-priority theme entry rediscover the default Vite epoch', async () => {
  const root = project({
    'src/global.css': '@import "tailwindcss"; @theme { --spacing: 0.25rem; }',
    'App.tsx': `import {View} from '@hozo/core'; export const App=()=> <View className="p-4"/>`,
  })
  const server = await serve(root)
  const companion = path.join(root, 'App.tsx.hozo.css')
  await server.transformRequest('/App.tsx')
  assert.match(readFileSync(companion, 'utf8'), /padding-top: 16px/)
  const plugin = server.config.plugins.find((entry) => entry.name === 'hozo')!
  const context = { warn: () => {}, addWatchFile: () => {} }
  const entry = path.join(root, 'global.css')
  writeFileSync(entry, '@import "tailwindcss"; @theme { --spacing: 0.5rem; }')
  await plugin.watchChange.call(context, entry, { event: 'create' })
  await server.transformRequest('/App.tsx')
  assert.match(readFileSync(companion, 'utf8'), /padding-top: 32px/)
  rmSync(entry)
  await plugin.watchChange.call(context, entry, { event: 'delete' })
  await server.transformRequest('/App.tsx')
  assert.match(readFileSync(companion, 'utf8'), /padding-top: 16px/)
})

test('the dev server lowers a static StyleX sheet imported from another file', async () => {
  const root = project({
    'styles.ts': `import * as stylex from '@stylexjs/stylex'
      export const styles = stylex.create({ root: { padding: 16, backgroundColor: 'red' } })`,
    'index.ts': `export { styles as cardStyles } from './styles'`,
    'App.tsx': `import * as stylex from '@stylexjs/stylex'
      import { View } from '@hozo/core'
      import { cardStyles } from './index'
      export const App = () => <View {...stylex.props(cardStyles.root)} />`,
  })
  const server = await serve(root)

  const result = await server.transformRequest('/App.tsx')
  assert.ok(result)
  assert.doesNotMatch(result.code, /stylex\.props/)
  const companion = readFileSync(path.join(root, 'App.tsx.hozo.css'), 'utf8')
  assert.match(companion, /padding-top: 16px/)
  assert.match(companion, /background-color: red/)
})

test('the dev server uses Vite aliases for StyleX imports and re-exports', async () => {
  const root = project({
    'styles.ts': `import * as stylex from '@stylexjs/stylex'
      export const styles = stylex.create({ root: { padding: 20, color: 'purple' } })`,
    'index.ts': `export { styles as cardStyles } from '@theme/styles'`,
    'App.tsx': `import * as stylex from '@stylexjs/stylex'
      import { View } from '@hozo/core'
      import { cardStyles } from '@theme'
      export const App = () => <View {...stylex.props(cardStyles.root)} />`,
  })
  const server = await serve(
    root,
    {},
    {
      '@theme/styles': path.join(root, 'styles.ts'),
      '@theme': path.join(root, 'index.ts'),
    },
  )

  const result = await server.transformRequest('/App.tsx')
  assert.ok(result)
  assert.doesNotMatch(result.code, /stylex\.props/)
  const companion = readFileSync(path.join(root, 'App.tsx.hozo.css'), 'utf8')
  assert.match(companion, /padding-top: 20px/)
  assert.match(companion, /color: purple/)
})

test('a class only a helper produces reaches the candidate stylesheet', async () => {
  const root = project({
    'App.tsx': APP,
    'accent.ts': "export const accent = () => 'bg-emerald-500'\n",
  })
  await serve(root)
  assert.match(candidates(root), /\.bg-emerald-500/)
})

test('editing a helper updates the candidate stylesheet', async () => {
  // The rescan inside `transform`, which is what makes a class written
  // during `next dev`/`vite dev` appear without a restart. Driven through
  // the server, so the file has to be on disk with a newer mtime -- the
  // cache skips a file it believes it has already seen.
  const root = project({
    'App.tsx': APP,
    'accent.ts': "export const accent = () => 'bg-emerald-500'\n",
  })
  const server = await serve(root)
  assert.match(candidates(root), /\.bg-emerald-500/)

  const helper = path.join(root, 'accent.ts')
  writeFileSync(helper, "export const accent = () => 'bg-rose-500'\n")
  await server.transformRequest('/accent.ts')

  const css = candidates(root)
  assert.match(css, /\.bg-rose-500/, 'the new class never reached the stylesheet')
})

test('deleting a file takes its classes with it', async () => {
  // Nothing else revisits an entry that stopped being scanned, so without
  // `watchChange` a deleted file's classes would stay in the stylesheet
  // for as long as the cache file survives.
  const root = project({
    'App.tsx': APP,
    'accent.ts': "export const accent = () => 'bg-emerald-500'\n",
  })
  const server = await serve(root)
  assert.match(candidates(root), /\.bg-emerald-500/)

  const helper = path.join(root, 'accent.ts')
  rmSync(helper)
  const plugin = server.config.plugins.find((p) => p.name === 'hozo')
  assert.ok(plugin?.watchChange, 'the plugin no longer handles watchChange')
  await (plugin.watchChange as (id: string, change: { event: string }) => unknown).call(
    plugin,
    helper,
    { event: 'delete' },
  )

  assert.doesNotMatch(candidates(root), /\.bg-emerald-500/, 'the deleted file kept its classes')
})

test('a file created while the server is up is scanned', async () => {
  const root = project({
    'App.tsx': APP,
    'accent.ts': "export const accent = () => 'bg-emerald-500'\n",
  })
  const server = await serve(root)

  const added = path.join(root, 'later.ts')
  writeFileSync(added, "export const other = () => 'bg-amber-500'\n")
  const plugin = server.config.plugins.find((p) => p.name === 'hozo')
  await (plugin!.watchChange as (id: string, change: { event: string }) => unknown).call(
    plugin,
    added,
    { event: 'create' },
  )
  await server.transformRequest('/later.ts')

  assert.match(candidates(root), /\.bg-amber-500/, 'a file created after startup was never scanned')
})

test('editing a component rewrites its stylesheet, and only when it changed', async () => {
  // The companion `.hozo.css` is written *next to the source*, inside the
  // project the watcher is watching. So a transform writes a file that
  // can trigger another transform, and the thing standing between that and
  // a loop is `writeFileIfChanged` refusing to rewrite identical bytes.
  const root = project({
    'App.tsx':
      'import { View } from \'@hozo/core\'\nexport const App = () => <View className="p-4" />\n',
  })
  const server = await serve(root)
  const companion = path.join(root, 'App.tsx.hozo.css')

  await server.transformRequest('/App.tsx')
  assert.match(readFileSync(companion, 'utf8'), /padding-top: 16px/)

  // The same module transformed again with unchanged source, which is
  // ordinary in dev -- an unrelated HMR round invalidates it and it comes
  // back through. The stylesheet must not be rewritten, or that transform
  // would invalidate the stylesheet it just wrote and start the next
  // round.
  //
  // `invalidateAll` is what makes this a test: without it Vite serves the
  // cached result, the plugin never runs, and the assertion holds for a
  // reason that has nothing to do with Hozo.
  const before = statSync(companion).mtimeMs
  server.moduleGraph.invalidateAll()
  await server.transformRequest('/App.tsx')
  assert.equal(statSync(companion).mtimeMs, before, 'an unchanged module rewrote its stylesheet')

  // A real edit does reach it.
  writeFileSync(
    path.join(root, 'App.tsx'),
    'import { View } from \'@hozo/core\'\nexport const App = () => <View className="p-8" />\n',
  )
  server.moduleGraph.invalidateAll()
  await server.transformRequest('/App.tsx')
  assert.match(
    readFileSync(companion, 'utf8'),
    /padding-top: 32px/,
    'the edit never reached the CSS',
  )
})

test("Tailwind's utilities arrive with the base layer they were written against", async () => {
  // Preflight is not a utility and names no classes: nothing in a source
  // file ever asks for `img { max-width: 100% }`. Which is exactly why a
  // project that gets the utilities and not the base sees images overflow
  // and links come out browser blue, with every class it *did* ask for
  // present and correct.
  const root = project({ 'App.tsx': APP, 'accent.ts': ACCENT })
  const server = await serve(root)

  const css = preflight(root)
  assert.match(css, /max-width: 100%/, 'images would overflow their container')
  assert.match(css, /text-decoration: inherit/, 'links would be browser blue')

  const result = await server.transformRequest('/App.tsx')
  assert.ok(result)
  assert.match(result.code, /preflight\.css/, 'the module did not import the base layer')
  // Ahead of the utilities. Element selectors lose every specificity
  // contest against a class, so this is the order with no ties to lose
  // rather than the order that wins them.
  assert.ok(
    result.code.indexOf('preflight.css') < result.code.indexOf('candidates.css'),
    'the base layer was imported after the utilities',
  )
})

test('a project with no Tailwind classes is handed no reset', async () => {
  // StyleX styles are literal property values: `{ padding: 16 }` is 16px
  // whatever the user agent thinks a `<div>` should be. Preflight is an
  // opinionated reset, and a project with no stake in Tailwind's
  // assumptions has not asked for one.
  const root = project({ 'App.tsx': NO_TAILWIND_APP })
  const server = await serve(root)

  assert.equal(candidates(root), '', 'the project was not Tailwind-free after all')
  assert.equal(preflight(root), '', "a StyleX-only project was given Tailwind's reset")

  // Still imported, and deliberately: an import that came and went as the
  // first Tailwind class was added would be a graph edge the bundler has
  // to be told about at the moment the decision flips.
  const result = await server.transformRequest('/App.tsx')
  assert.ok(result)
  assert.match(result.code, /preflight\.css/)
})

test('`preflight` overrides the inference in both directions', async () => {
  const off = project({ 'App.tsx': APP, 'accent.ts': ACCENT })
  await serve(off, { preflight: false })
  assert.equal(preflight(off), '', 'a project that declined the base layer was given one')

  const on = project({ 'App.tsx': NO_TAILWIND_APP })
  await serve(on, { preflight: true })
  assert.match(preflight(on), /max-width: 100%/, 'a project that asked for it went without')
})

test('font faces are hoisted even when a StyleX-only project declines Preflight', async () => {
  const root = project({ 'App.tsx': NO_TAILWIND_APP })
  await serve(root, {
    preflight: false,
    fontFaceCss: '@font-face { font-family: "Fixture"; src: url("/Fixture.woff2"); }',
  })
  const css = preflight(root)
  assert.match(css, /@font-face/)
  assert.match(css, /Fixture\.woff2/)
  assert.doesNotMatch(css, /max-width: 100%/)
})

test('the base layer follows the project across an edit', async () => {
  // The candidate stylesheet decides it, and that is rewritten whenever a
  // scanned file changes. A project that gains its first Tailwind class
  // while the server is up gains the base layer with it.
  const root = project({ 'App.tsx': NO_TAILWIND_APP })
  const server = await serve(root)
  assert.equal(preflight(root), '')

  writeFileSync(path.join(root, 'App.tsx'), APP)
  writeFileSync(path.join(root, 'accent.ts'), ACCENT)
  await server.transformRequest('/App.tsx')

  assert.match(preflight(root), /max-width: 100%/, 'the first Tailwind class brought no base layer')
})

test('a project whose Tailwind is all static still gets the base layer', async () => {
  // The case the first version of this got wrong. It read "does the
  // project use Tailwind" off the candidate stylesheet, and candidates are
  // by definition the classes the compiler *couldn't* read -- so a project
  // written the ordinary way, static `className` the compiler reads
  // exactly, reported none and was refused the reset it most needed.
  const root = project({
    'App.tsx':
      `import { View } from '@hozo/core'\n` + `export const App = () => <View className="p-4" />\n`,
  })
  await serve(root)

  assert.equal(candidates(root), '', 'a static class is not supposed to be a candidate')
  assert.match(preflight(root), /max-width: 100%/, 'the base layer went missing')
})

test('MDX authored against Hozo compiles, and its prose is not scanned', async () => {
  // The whole MDX path, through a real bundler with the real plugin.
  //
  // Two things have to hold at once and they pull in opposite
  // directions. The primitives written in the `.mdx` have to lower, which
  // needs Hozo to see JSX -- so this pass runs *after* the MDX plugin,
  // unlike every other file. And the prose must not reach the candidate
  // sheet, which is why `.mdx` is kept out of the project walk: on disk
  // the file is Markdown, and a byte scan of Markdown is a byte scan of
  // English.
  //
  // `jsx: true` is what makes the first half possible at all. Without it
  // `@mdx-js/mdx` folds to `_jsx()` calls, which Hozo's parser cannot
  // read. `@mdx-js/rollup` and `@next/mdx` both expose it; `@astrojs/mdx`
  // does not, which is why Astro still wants a `.tsx` island.
  const { default: mdx } = await import('@mdx-js/rollup')
  const { default: react } = await import('@vitejs/plugin-react')
  const root = project({
    'page.mdx': [
      "import { View, Text } from '@hozo/core'",
      '',
      '# A catalogue page',
      '',
      'The block layout puts the table behind a visible border, and the',
      'grid stays hidden until the isolate scrolls into view.',
      '',
      '<View className="p-4">',
      '  <Text className="text-xl">inline in MDX</Text>',
      '</View>',
      '',
    ].join('\n'),
  })
  // `jsx: true` means the MDX plugin stops before folding to `_jsx()`, so
  // something downstream has to compile the JSX it leaves behind, and
  // Vite does not do that for `.mdx` on its own. A project wiring this up
  // needs the same line -- worth knowing, because without it the failure
  // is `vite:import-analysis` complaining about invalid JS syntax, which
  // says nothing about MDX.
  //
  // Hozo before React, exactly as `examples/login-demo` has it: both are
  // ordinary plugins, order within that bucket is registration order, and
  // Hozo has to see the JSX first.
  const server = await serve(
    root,
    {},
    {},
    // React is told nothing about `.mdx`: this package's transformed pass
    // compiles the JSX it leaves behind, and asking Vite's core transform to
    // claim `.mdx` would take that step away before the pass ever runs.
    [react()],
    [
      // `enforce: 'pre'` and registered before `hozo()`: the MDX plugin
      // ships without one, so Vite's own transform would otherwise be handed
      // the raw Markdown and fail on the `#` of a heading.
      { ...mdx({ jsx: true }), enforce: 'pre' },
    ],
  )

  const result = await server.transformRequest('/page.mdx')
  assert.ok(result, 'the module was not transformed')
  assert.match(result.code, /hozo-view/, 'the View written in MDX did not lower')
  assert.doesNotMatch(result.code, /@hozo\/core/, 'the primitive import survived')

  const companion = readFileSync(path.join(root, 'page.mdx.hozo.css'), 'utf8')
  assert.match(companion, /padding-top: 16px/)
  assert.match(companion, /font-size: 20px/)

  // Every one of these is an English word and a real Tailwind utility,
  // and none of them is a class anybody wrote.
  for (const prose of ['block', 'table', 'visible', 'border', 'grid', 'hidden', 'isolate']) {
    assert.doesNotMatch(candidates(root), new RegExp(`.${prose} {`), `prose leaked: ${prose}`)
  }
})

test('MDX folded to _jsx() before Hozo saw it compiles anyway', async () => {
  // The other half of the test above, and the one that matters more.
  //
  // Without `jsx: true` the MDX plugin folds the document to `_jsx(View,
  // {...})` and there is no JSX left to read. Nothing then failed: the
  // elements rendered, the class names sat on them uncompiled, and a
  // project that also runs Tailwind over the same tree got rules for them
  // anyway -- which is exactly the app this was found on. A Hozo-only
  // project lost the styling for those elements and was told nothing.
  // `@astrojs/mdx` exposes no `jsx` option at all (#137), so this was
  // never a setting somebody forgot on Astro.
  //
  // Now the calls are put back as JSX before lowering reads them, and
  // this pass folds them again at the end -- which it was already doing
  // to its own output. This test used to assert the opposite, in the same
  // words: "this fixture was supposed to be unlowerable".
  const { default: mdx } = await import('@mdx-js/rollup')
  const { default: react } = await import('@vitejs/plugin-react')
  const root = project({
    'page.mdx': [
      "import { View, Text } from '@hozo/core'",
      '',
      '# A catalogue page',
      '',
      '<View className="p-4">',
      '  <Text className="text-xl">inline in MDX</Text>',
      '</View>',
      '',
    ].join('\n'),
    // Vite resolves `@hozo/core` for real and the temporary project has no
    // node_modules, so it needs a target. A stub rather than the real
    // package: what is under test is what the plugin does to the file, and
    // the components are never rendered.
    'core-stub.js': 'export const View = () => null\nexport const Text = () => null\n',
  })
  const collected = collectWarnings()
  const server = await serve(
    root,
    {},
    { '@hozo/core': path.join(root, 'core-stub.js') },
    [react()],
    // No `jsx: true`, which is the whole point. The plugin still needs an
    // `enforce: 'pre'` or Vite's own transform is handed raw Markdown.
    [{ ...mdx(), enforce: 'pre' }],
    collected.logger,
  )

  const result = await server.transformRequest('/page.mdx')
  assert.ok(result, 'the module was not transformed')
  assert.match(result.code, /hozo-view/, 'the folded primitives did not lower')
  // Both of them, not only the outer one: the nested `Text` was a child of
  // a call rather than of an element, which is the part a naive un-fold
  // would have flattened.
  assert.match(result.code, /hozo-\w+-r0-0/, 'View did not lower')
  assert.match(result.code, /hozo-\w+-r0-1/, 'the nested Text did not lower')
  // And the class names are gone, rather than sitting beside the compiled
  // ones. `p-4` surviving would mean the element carried both.
  assert.doesNotMatch(result.code, /"p-4"/, 'the raw class name is still on the element')
  // Still calls, in the runtime the file was already using: this pass
  // hands the file to a bundler as JavaScript, and JSX left in it would
  // not parse.
  assert.doesNotMatch(result.code, /<div/, 'JSX was left in the module')

  assert.deepEqual(
    collected.warnings.filter((message) => message.includes('_jsx()')),
    [],
    'warned about calls it actually compiled',
  )
})

test('and an MDX call with no JSX spelling is still reported', async () => {
  // What is left of the warning. A fold's own output can always be
  // written back as JSX -- it came from JSX -- so the calls that cannot
  // are the hand-written ones, which an `.mdx` can hold because its ESM
  // block is ordinary JavaScript. A computed prop name is one: there is
  // no attribute that spells it, and the un-folder declines rather than
  // approximating.
  //
  // Beside markup that does compile, because the decision is per call the
  // way every other one is per tag: one call it cannot read is not a
  // reason to leave the page uncompiled.
  const { default: mdx } = await import('@mdx-js/rollup')
  const { default: react } = await import('@vitejs/plugin-react')
  const root = project({
    'page.mdx': [
      "import { View, Text } from '@hozo/core'",
      '',
      'export const odd = _jsx(View, { [key]: 1 })',
      '',
      '<Text className="text-xl">compiled</Text>',
      '',
    ].join('\n'),
    'core-stub.js': 'export const View = () => null\nexport const Text = () => null\n',
  })
  const collected = collectWarnings()
  const server = await serve(
    root,
    {},
    { '@hozo/core': path.join(root, 'core-stub.js') },
    [react()],
    [{ ...mdx(), enforce: 'pre' }],
    collected.logger,
  )

  const result = await server.transformRequest('/page.mdx')
  assert.ok(result, 'the module was not transformed')
  assert.match(result.code, /hozo-\w+-r0-0/, 'the markup beside it did not lower')

  const warning = collected.warnings.find((message) => message.includes('_jsx()'))
  assert.ok(
    warning,
    `no warning about the call left folded. Warnings: ${JSON.stringify(collected.warnings)}`,
  )
  // The name of what is still uncompiled, so the message points at the
  // markup rather than at the file.
  assert.match(warning, /View/)
  assert.doesNotMatch(warning, /Text/)
  // And both routes out, since which one applies depends on the host.
  assert.match(warning, /jsx: true/)
  assert.match(warning, /\.tsx component/)
})

test('MDX that compiles is not warned about', async () => {
  // The same plugin with `jsx: true`. A warning here would be the kind
  // that teaches people to ignore warnings.
  const { default: mdx } = await import('@mdx-js/rollup')
  const { default: react } = await import('@vitejs/plugin-react')
  const root = project({
    'page.mdx': [
      "import { View } from '@hozo/core'",
      '',
      '<View className="p-4">compiled</View>',
      '',
    ].join('\n'),
  })
  const collected = collectWarnings()
  const server = await serve(
    root,
    {},
    {},
    [react()],
    [{ ...mdx({ jsx: true }), enforce: 'pre' }],
    collected.logger,
  )

  const result = await server.transformRequest('/page.mdx')
  assert.match(result?.code ?? '', /hozo-view/, 'the fixture did not lower')
  assert.deepEqual(
    collected.warnings.filter((message) => message.includes('_jsx()')),
    [],
  )
})

test("a declared class helper's literal compiles to a scoped rule (#964)", async () => {
  const source = `import { View } from '@hozo/core'
import { cn } from '@/lib/utils'
export const Card = ({ className }) => <View className={cn('p-4 hover:p-6', className)} />
`
  const declared = project({
    'Card.tsx': source,
    'lib/utils.ts': 'export const cn = (...a) => a.join(" ")\n',
  })
  const server = await serve(
    declared,
    { classHelpers: [{ module: '@/lib/utils', name: 'cn' }] },
    { '@/lib/utils': path.join(declared, 'lib', 'utils.ts') },
  )
  const result = await server.transformRequest('/Card.tsx')
  assert.ok(result, 'the module was not transformed')
  assert.doesNotMatch(result.code, /\bcn\(/, 'the call was carried rather than read')
  const companion = readFileSync(path.join(declared, 'Card.tsx.hozo.css'), 'utf8')
  assert.match(companion, /:hover/)
})

test('a cn that wraps clsx is found with no declaration, and recognize: false undoes it (#964)', async () => {
  const card = `import { View } from '@hozo/core'
import { cn } from '@/lib/utils'
export const Card = ({ className }) => <View className={cn('p-4 hover:p-6', className)} />
`
  const utils = `import { clsx, type ClassValue } from 'clsx'
export function cn(...inputs: ClassValue[]) { return clsx(inputs) }
`
  const transformCard = async (options: HozoOptions) => {
    const root = project({ 'Card.tsx': card, 'lib/utils.ts': utils })
    const server = await serve(root, options, { '@/lib/utils': path.join(root, 'lib', 'utils.ts') })
    const result = await server.transformRequest('/Card.tsx')
    assert.ok(result, 'the module was not transformed')
    return result.code
  }
  assert.doesNotMatch(await transformCard({}), /\bcn\(/, 'the helper was not found')
  assert.match(
    await transformCard({
      classHelpers: [{ module: '@/lib/utils', name: 'cn', recognize: false }],
    }),
    /\bcn\(/,
    'the declaration did not override what was found',
  )
})

test("shadcn/ui's cn keeps the real merger for an opaque caller class list (#1878)", async () => {
  const card = `import { View } from '@hozo/core'
import { cn } from '@/lib/utils'
export const Card = ({ className }) => <View className={cn('px-3 uppercase', className)} />
`
  const utils = `import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)) }
`
  const root = project({ 'Card.tsx': card, 'lib/utils.ts': utils })
  const server = await serve(root, {}, { '@/lib/utils': path.join(root, 'lib', 'utils.ts') })
  const result = await server.transformRequest('/Card.tsx')
  assert.ok(result, 'the module was not transformed')
  assert.match(result.code, /\bcn\(/)
  assert.doesNotMatch(result.code, /hozo-conflict-/)
  const companion = readFileSync(path.join(root, 'Card.tsx.hozo.css'), 'utf8')
  assert.doesNotMatch(companion, /hozo-conflict-/)
})

test('Vite compiles a merger only when its resolved entry matches the generated rules', async () => {
  const require = createRequire(new URL('../../tailwind-conformance/package.json', import.meta.url))
  const card = `import { View } from '@hozo/core'
import { twMerge } from 'tailwind-merge'
export const Card = () => <View className={twMerge('ps-8', 'px-2')} />`
  for (const [entry, verified] of [
    [require.resolve('tailwind-merge'), true],
    [require.resolve('tailwind-merge-legacy'), false],
  ] as const) {
    // Resolve a raw ESM entry, so the test assesses the shipped bytes rather
    // than Vite's generated dependency cache.
    const esm = path.join(path.dirname(entry), 'bundle-mjs.mjs')
    const root = project({ 'Card.tsx': card, 'merger.mjs': readFileSync(esm, 'utf8') })
    const server = await serve(root, {}, { 'tailwind-merge': path.join(root, 'merger.mjs') })
    const output = await server.transformRequest('/Card.tsx')
    assert.ok(output)
    assert.equal(/\btwMerge\(/.test(output.code), !verified, output.code)
    if (verified) {
      const css = readFileSync(path.join(root, 'Card.tsx.hozo.css'), 'utf8')
      assert.match(css, /padding-inline-start: 8px/)
      assert.doesNotMatch(css, /padding-inline-start: 32px/)
    }
  }

  const entry = require.resolve('tailwind-merge')
  const root = project({ 'Card.tsx': card })
  const server = await serve(root, {}, {}, [
    {
      name: 'external-merger',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'tailwind-merge') return { id: entry, external: true }
      },
    },
  ])
  const output = await server.transformRequest('/Card.tsx')
  assert.match(output?.code ?? '', /\btwMerge\(/)
})

test('a file outside the content walk that carries a class the stylesheet lacks is reported (#2048)', async () => {
  const root = project({
    'App.tsx': `import { Demo } from './docs/demo'\nexport const App = () => <Demo />\n`,
    'docs/demo.tsx': `import { View } from '@hozo/core'
const widths = { wide: 'w-96', narrow: 'w-32' }
export const Demo = ({ size }) => <View className={widths[size]} />
`,
  })
  const { warnings, logger } = collectWarnings()
  const server = await serve(
    root,
    { content: { include: ['App.tsx'] }, unloweredReactNativeJsx: 'allow' },
    {},
    [],
    [],
    logger,
  )
  await server.transformRequest('/App.tsx')
  assert.ok(!warnings.some((w) => w.includes('CLASS_NOT_IN_RUNTIME_MAP')), 'App.tsx is walked')
  await server.transformRequest('/docs/demo.tsx')
  const missing = warnings.filter((w) => w.includes('CLASS_NOT_IN_RUNTIME_MAP'))
  assert.ok(missing.length > 0, warnings.join('\n'))
  assert.ok(
    missing.every((w) => /demo\.tsx:2/.test(w)),
    missing.join('\n'),
  )
})

test('an empty content.include hands plain classes to another stylesheet, so none is reported missing (#2250)', async () => {
  // Envarly's migration setup: Tailwind's own plugin styles every plain
  // className, and Hozo is told to walk nothing.
  const root = project({
    'App.tsx': `import { View } from '@hozo/core'
const widths = { wide: 'w-96', narrow: 'w-32' }
export const App = ({ size }) => (
  <div className="flex flex-col h-screen overflow-hidden">
    <View className={widths[size]} />
  </div>
)
`,
  })
  const { warnings, logger } = collectWarnings()
  const server = await serve(
    root,
    { content: { include: [] }, unloweredReactNativeJsx: 'allow' },
    {},
    [],
    [],
    logger,
  )
  await server.transformRequest('/App.tsx')
  assert.ok(!warnings.some((w) => w.includes('CLASS_NOT_IN_RUNTIME_MAP')), warnings.join('\n'))
})

test('with Tailwind’s Vite plugin beside Hozo, a file outside a partial walk is not reported', async () => {
  // A migration that hands Hozo one folder and leaves the rest to Tailwind.
  const root = project({
    'hozo/Card.tsx': `import { View } from '@hozo/core'\nexport const Card = () => <View className="p-4" />\n`,
    'legacy/Page.tsx': `export const Page = () => <div className="flex flex-col h-screen" />\n`,
  })
  // Only the name is read; a stand-in keeps the test off Tailwind's own build.
  const tailwind = (name: string) => ({ name })
  const { warnings, logger } = collectWarnings()
  const server = await serve(
    root,
    { content: { include: ['hozo/**'] }, unloweredReactNativeJsx: 'allow' },
    {},
    [tailwind('@tailwindcss/vite:scan'), tailwind('@tailwindcss/vite:generate:serve')],
    [],
    logger,
  )
  await server.transformRequest('/legacy/Page.tsx')
  assert.ok(!warnings.some((w) => w.includes('CLASS_NOT_IN_RUNTIME_MAP')), warnings.join('\n'))
})

test('without Tailwind’s plugin, the same partial walk still reports the file outside it', async () => {
  const root = project({
    'hozo/Card.tsx': `import { View } from '@hozo/core'\nexport const Card = () => <View className="p-4" />\n`,
    'legacy/Page.tsx': `export const Page = () => <div className="flex flex-col h-screen" />\n`,
  })
  const { warnings, logger } = collectWarnings()
  const server = await serve(
    root,
    { content: { include: ['hozo/**'] }, unloweredReactNativeJsx: 'allow' },
    {},
    [{ name: 'tailwindcss-lookalike' }],
    [],
    logger,
  )
  await server.transformRequest('/legacy/Page.tsx')
  const missing = warnings.filter((w) => w.includes('CLASS_NOT_IN_RUNTIME_MAP'))
  assert.ok(missing.length > 0, warnings.join('\n'))
  assert.ok(
    missing.every((w) => /Page\.tsx:1/.test(w)),
    missing.join('\n'),
  )
})

// During dev Vite runs `buildStart` for the client environment only, and a
// server that is not in middleware mode starts it when it listens. Astro loads
// its content config through the SSR environment before it listens, so the
// first transform the plugin saw arrived with no project scanned, threw, and
// left the site's docs collection empty.
test('a server-side transform before the server listens still compiles', async () => {
  const root = project({
    'App.tsx': `import { View } from '@hozo/core'\nexport const App = () => <View className="p-4" />\n`,
    'Card.tsx': `import { View } from '@hozo/core'\nexport const Card = () => <View className="m-2" />\n`,
    'accent.ts': "export const accent = () => 'bg-emerald-500'\n",
  })
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    server: { watch: null, preTransformRequests: false },
    resolve: {
      alias: {
        'react/jsx-dev-runtime': createRequire(import.meta.url).resolve('react/jsx-dev-runtime'),
        ...generatedAliases(),
      },
    },
    plugins: [hozo()],
  })
  servers.push(server)

  const result = await server.environments.ssr.transformRequest('/App.tsx')
  assert.match(result?.code ?? '', /hozo-view/)
  // The scan ran: a class from a file no request has reached is a candidate.
  assert.match(candidates(root), /\.bg-emerald-500/)
  // The client's own start afterwards is not a second scan that fails.
  await server.environments.client.pluginContainer.buildStart({})
  const again = await server.environments.client.transformRequest('/Card.tsx')
  assert.match(again?.code ?? '', /hozo-view/)
})
