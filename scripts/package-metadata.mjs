// The publishing metadata for every package, in one place.
//
// The published packages need the same eight fields to agree, and a registry is
// unforgiving about disagreement: a wrong `exports` path produces a
// package that installs cleanly and imports nothing, and npm has no undo
// past 72 hours. Keeping the shape here rather than in every package means
// the answer to "what does a Hozo package look like" has one place to be
// wrong in; `check-packages.mjs` re-derives it and fails on any hand edit
// that drifted, then looks inside the tarballs to see whether the answer
// was true.
//
//   node scripts/package-metadata.mjs        # write
//   node scripts/package-metadata.mjs --check # verify, exit 1 on drift
//
// Deliberately *not* a generator that owns the whole file: each package's
// dependencies, peer ranges and scripts are its own business. This writes
// only the fields listed in `SHARED` and `PACKAGES`.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { facadedOwners, generatedLeaves } from './generated-abi.mjs'
import { stabilityProblem } from './package-stability.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The version every package publishes at. They release in lockstep.
 *
 * Read from a package rather than written here, because Changesets owns
 * it: a release bumps all packages together (`.changeset/config.json` has them
 * as a `fixed` group), and a constant in this file would be rewritten back
 * over the bump on the next run. `check-packages.mjs` is what makes the
 * lockstep an assertion rather than an intention.
 */
export const VERSION = JSON.parse(
  readFileSync(path.join(root, 'packages', 'compiler', 'package.json'), 'utf8'),
).version

export const REPOSITORY = 'https://github.com/iray-tno/hozo'

/** The landing site, which is also where the conformance matrix and REPL live. */
export const SITE = 'https://iray-tno.github.io/hozo/'

/**
 * Per-package entry points and keywords.
 *
 * `main`/`exports` name `./dist` rather than `./src`, in the workspace as
 * well as in the tarball. The alternative -- source in the workspace,
 * `dist` swapped in by `publishConfig` at publish time -- keeps the dev
 * loop a step shorter, and was rejected twice over. `@hozo/core` and
 * `@hozo/behaviors` are `.tsx`, and Node's type stripping does not transform
 * JSX, so those two cannot be loaded from source at all. And the two bugs
 * this build's first type-check turned up had both survived by the
 * published shape never being the shape under test.
 */
const PACKAGES = {
  a2ui: {
    stability: {
      level: 'stable',
      experimentalEntries: {
        './basic': "A2UI's own Basic Catalog is new here. This includes the entries below it.",
      },
    },
    // Only the /charts and /basic/media presenters need these. Prompt builders
    // and the unified Basic + Hozo UI catalog work without installing them.
    peerOverrides: {
      '@hozo/charts': 'workspace:^',
      '@hozo/media': 'workspace:^',
    },
    peerMetadataOverrides: {
      '@hozo/charts': { optional: true },
      '@hozo/media': { optional: true },
    },
    dependencyOverrides: {
      '@hozo/core': 'workspace:^',
      '@hozo/svg': 'workspace:^',
      '@hozo/ui': 'workspace:^',
      zod: '4.6.6',
    },
    description:
      'DOM-free A2UI v1.0 renderer and unified Basic + @hozo/ui semantic catalog for Web and React Native.',
    exports: {
      '.': './dist/index.js',
      './schemas': './dist/schemas.js',
      './catalog': './src/hozo-catalog.tsx',
      './charts/schemas': './dist/charts-schemas.js',
      './charts': './src/charts-catalog.tsx',
      './basic/schemas': './dist/basic-schemas.js',
      './basic': './src/basic-catalog.tsx',
      './basic/media': './src/basic-media.tsx',
      './hozo.manifest.json': './hozo.manifest.json',
    },
    // On `react-native`, route internal `zod` loads through a CJS wrapper so
    // Metro resolves `zod`'s CommonJS entry instead of its ESM `export * as`
    // syntax (which bare React Native's default Babel preset does not lower).
    imports: {
      '#zod': {
        'react-native': {
          types: './src/zod-esm.d.mts',
          default: './src/zod-cjs.cjs',
        },
        types: './src/zod-esm.d.mts',
        default: './src/zod-esm.mjs',
      },
      '#open-url': {
        'react-native': './src/open-url.native.ts',
        default: './src/open-url.ts',
      },
    },
    // `./catalog` ships as source so each consumer compiles it against its own theme,
    // matching `@hozo/ui`. Generated `.hozo.css` belongs to the consumer, never the tarball.
    files: ['dist', 'src', '!src/**/*.hozo.css', 'hozo.manifest.json'],
    hozo: { manifest: './hozo.manifest.json' },
    keywords: ['react-native', 'react', 'a2ui', 'agent-ui', 'design-system', 'zod'],
    initial: {
      name: '@hozo/a2ui',
      type: 'module',
      scripts: {
        build: 'node ../../scripts/clean-package-dist.mjs && tsc -p .',
        typecheck: 'tsc -p tsconfig.catalog.json --noEmit',
        test: 'node --test --test-concurrency=1 src/*.test.ts && tsc -p tsconfig.catalog.json --noEmit',
      },
      peerDependencies: { react: '^19.0.0', 'react-native': '>=0.87' },
      peerDependenciesMeta: { 'react-native': { optional: true } },
      devDependencies: {
        '@hozo/charts': 'workspace:^',
        '@hozo/media': 'workspace:^',
        '@types/node': '26.2.0',
        '@types/react': '^19.2.18',
        react: '^19.2.8',
        'react-native': '^0.87.1',
        'react-test-renderer': '^19.2.8',
      },
    },
  },
  canvas: {
    stability: { level: 'stable' },
    exports: { '.': './dist/index.js' },
    native: true,
    keywords: ['react-native', 'canvas', 'graphics', 'skia', 'charts'],
  },
  charts: {
    stability: { level: 'stable' },
    dependencyOverrides: { '@hozo/behaviors': 'workspace:^' },
    exports: { '.': './dist/index.js' },
    native: true,
    keywords: ['react-native', 'react', 'charts', 'svg', 'accessibility', 'data-visualization'],
  },
  'commit-graph': {
    stability: {
      level: 'experimental',
      missing: 'It is new, and has not been run on a phone or with a screen reader yet.',
    },
    dependencyOverrides: {
      '@hozo/behaviors': 'workspace:^',
      '@hozo/primitives': 'workspace:^',
      '@hozo/semantics': 'workspace:^',
      '@hozo/svg': 'workspace:^',
    },
    description:
      'A commit history with its branches and merges drawn beside it, for Web and React Native.',
    exports: { '.': './dist/index.js' },
    native: true,
    keywords: ['react-native', 'react', 'git', 'commit-graph', 'svg', 'accessibility'],
    initial: {
      name: '@hozo/commit-graph',
      type: 'module',
      scripts: {
        build: 'node ../../scripts/clean-package-dist.mjs && tsc -p .',
        typecheck: 'tsc -p . --noEmit',
        test: "node -e \"require('node:fs').rmSync('.test-build', { recursive: true, force: true })\" && tsc -p tsconfig.test.json && node --test .test-build/*.test.js",
      },
      peerDependencies: { react: '^19.0.0', 'react-native': '>=0.87' },
      peerDependenciesMeta: { 'react-native': { optional: true } },
      devDependencies: {
        '@types/react': '^19.2.18',
        '@types/react-dom': '^19.2.4',
        react: '19.2.8',
        'react-dom': '19.2.8',
        'react-native': '^0.87.1',
      },
    },
  },
  three: {
    stability: {
      level: 'stable',
      experimentalEntries: {
        './r3f-native': 'Native GPU rendering is still being proven on devices.',
      },
    },
    exports: {
      '.': './dist/index.js',
      './conformance-scenes': './dist/conformance-scenes.js',
      './r3f': './dist/r3f.js',
      './r3f-native': './dist/r3f-native-unavailable.js',
      './scene-conformance.json': './scene-conformance.json',
      './webgl': './dist/webgl-renderer.js',
      './webgpu': './dist/webgpu.js',
    },
    files: ['conformance.md', 'dist', 'scene-conformance.json', 'scene-conformance.md'],
    // The package root is already portable. Only this explicit WebGL entry
    // point needs a Native rejection module, so it must not make the whole
    // package claim a React Native implementation or peer dependency.
    nativeTargets: {
      './r3f': './dist/r3f-react-native.js',
      './r3f-native': './dist/r3f-native.js',
      './webgl': './dist/webgl-react-native.js',
      './webgpu': './dist/webgpu-react-native.js',
    },
    scriptOverrides: {
      'test:browser': 'node scripts/check-offscreen.mjs && node scripts/check-context-loss.mjs',
    },
    keywords: ['react-native', 'three.js', '3d', 'canvas', 'graphics'],
  },
  compiler: {
    stability: { level: 'internal' },
    dependencyOverrides: { 'jsonc-parser': '^3.3.1' },
    exports: {
      '.': './dist/index.js',
      './project': './dist/project.js',
      './lower': './dist/lower.js',
      './analysis': './dist/analysis.js',
      './canvas': './dist/canvas.js',
      './diagnostics': './dist/diagnostics.js',
      // Dependency-free: the REPL bundles it for the browser.
      './format-jsx': './dist/format-jsx.js',
      './sources': './dist/sources.js',
      './manifest': './dist/manifest.js',
      './manifest/cli': './dist/manifest-command.js',
      // What `hozo explain` reads: generated by scripts/diagnostic-catalog.mjs,
      // kept current by tailwind-conformance's diagnostics test.
      './diagnostics.json': './diagnostics.json',
    },
    files: ['dist', 'diagnostics.json'],
    keywords: ['react-native', 'compiler', 'rust', 'napi', 'tailwind'],
  },
  core: {
    stability: { level: 'stable' },
    // `./error-boundary` is a leaf an app imports at its root, so the
    // boundary exists even when evaluating this package's index throws
    // (decision 017). One forward serves both platforms: the owner's export
    // carries the Native condition.
    exports: {
      '.': './dist/index.js',
      './error-boundary': './dist/error-boundary.js',
      './hozo.manifest.json': './hozo.manifest.json',
    },
    noNative: ['./error-boundary'],
    // Core writes no classes, but it depends on @hozo/patterns, which does.
    // The startup capture descends only through packages with a manifest
    // (#2047), so without one an app that installs only @hozo/core never
    // captures @hozo/patterns and the load guard stops its build.
    files: ['dist', 'hozo.manifest.json'],
    hozo: { manifest: './hozo.manifest.json' },
    native: true,
    keywords: ['react-native', 'react', 'components', 'accessibility', 'universal'],
  },
  primitives: {
    stability: { level: 'stable' },
    // `./windowing` is the list's window arithmetic, for a Web component
    // that is its own scroller and cannot be a `FlatList` (#1380). A subpath
    // rather than the entry, which `@hozo/core` re-exports whole.
    // `./error-boundary` imports nothing from Hozo, so importing it alone
    // evaluates none of Hozo (decision 017).
    exports: {
      '.': './dist/index.js',
      './error-boundary': './dist/error-boundary.js',
      './windowing': './dist/windowing.js',
    },
    noNative: ['./windowing'],
    native: true,
    keywords: ['react-native', 'react', 'primitives', 'components', 'universal'],
  },
  patterns: {
    stability: { level: 'stable' },
    dependencyOverrides: { '@hozo/primitives': 'workspace:^', '@hozo/typography': 'workspace:^' },
    exports: { '.': './dist/index.js', './hozo.manifest.json': './hozo.manifest.json' },
    files: ['dist', 'hozo.manifest.json'],
    hozo: { manifest: './hozo.manifest.json' },
    native: true,
    keywords: ['react-native', 'react', 'patterns', 'accessibility', 'components'],
  },
  form: {
    stability: { level: 'stable' },
    dependencyOverrides: { '@hozo/engine': 'workspace:^' },
    exports: { '.': './dist/index.js', './hozo.manifest.json': './hozo.manifest.json' },
    // Manifest v2 (#2044); `scripts/component-manifests.mjs` keeps it current.
    files: ['dist', 'hozo.manifest.json'],
    hozo: { manifest: './hozo.manifest.json' },
    native: true,
    keywords: ['react-native', 'react', 'form', 'date-picker', 'calendar', 'accessibility'],
  },
  ui: {
    stability: { level: 'stable' },
    // Markdown's parser. Only `./markdown` imports it: Metro does not
    // tree-shake, so an app that never renders Markdown must not reach it
    // through `.`.
    dependencyOverrides: { marked: '^18.4.0' },
    // The consumer compiles these components against its own theme. A dist
    // entry would bypass that compilation; CSS imports must survive shaking.
    exports: {
      '.': './src/index.ts',
      './markdown': './src/markdown.tsx',
      './theme.css': './src/theme.css',
      './hozo.manifest.json': './hozo.manifest.json',
      './spec.json': './spec.json',
    },
    // Local consumer builds can leave generated CSS next to the source. It
    // belongs to that consumer's theme, not the source-distributed tarball.
    // The manifest is what a caller's build reads instead of the source
    // (#950); `scripts/component-manifests.mjs` keeps it current.
    files: ['src', '!src/**/*.hozo.css', 'hozo.manifest.json', 'COMPONENTS.md', 'spec.json'],
    hozo: { manifest: './hozo.manifest.json' },
    // `index.ts` warns in development when nothing compiled the package.
    sideEffects: ['./src/**/*.css', './src/index.ts'],
    keywords: ['react-native', 'react', 'design-system', 'tailwind', 'accessibility'],
  },
  semantics: {
    stability: { level: 'stable' },
    dependencyOverrides: { '@hozo/primitives': 'workspace:^' },
    exports: { '.': './dist/index.js' },
    // Absent until now, and `index.native.tsx` was unreachable because of
    // it: Metro resolved the DOM build and rendered <div> on a phone.
    native: true,
    keywords: ['react-native', 'react', 'semantics', 'landmarks', 'accessibility', 'universal'],
  },
  typography: {
    stability: { level: 'stable' },
    dependencyOverrides: { '@hozo/behaviors': 'workspace:^' },
    initial: { devDependencies: { shiki: '4.4.3' } },
    exports: {
      '.': './dist/index.js',
      './code/model': './dist/code/model.js',
      './code/shiki': './dist/code/shiki.js',
      './code/meta': './dist/code/meta.js',
      './code/lines': './dist/code-lines.js',
      './code/lines/native': './dist/code-lines.native.js',
      './fonts': './dist/fonts.js',
      './fonts/expo': './dist/fonts-expo.js',
      './fonts/native': './dist/fonts-native.js',
    },
    noNative: [
      './code/lines/native',
      './code/model',
      './code/shiki',
      './code/meta',
      './fonts',
      './fonts/expo',
      './fonts/native',
    ],
    native: true,
    keywords: ['react-native', 'react', 'typography', 'cjk', 'ruby', 'accessibility'],
  },
  engine: {
    stability: { level: 'internal' },
    exports: {
      '.': './dist/index.js',
      './navigation': './dist/navigation-entry.js',
      './project': './dist/project.js',
    },
    // Metro resolves `.native.js` by filename suffix only while a package
    // has no `exports`; once it does, conditions take over and the suffix
    // is ignored. Naming the condition is what keeps the native build
    // reaching `index.native.js` instead of the DOM one.
    native: true,
    // This module registers the one-per-app subscriptions that feed the
    // ambient Native stores. Every other runtime module is declaration-only
    // at import time and can be removed when none of its exports are used.
    sideEffects: ['./dist/hooks.native.js'],
    keywords: ['react-native', 'runtime', 'styles', 'animation'],
  },
  'rn-compat': {
    stability: { level: 'stable' },
    exports: { '.': './dist/index.js' },
    native: true,
    keywords: ['react-native', 'compatibility', 'migration', 'react-native-web'],
  },
  webview: {
    stability: { level: 'stable' },
    // Native resolves `className` through the project's candidate map, as
    // `@hozo/media`'s Video does.
    dependencyOverrides: { '@hozo/engine': 'workspace:^' },
    exports: { '.': './dist/index.js' },
    native: true,
    peerOverrides: { 'react-native-webview': '>=13' },
    keywords: ['react-native', 'react', 'webview', 'iframe', 'embed'],
  },
  media: {
    stability: { level: 'stable' },
    // Native Video resolves its `className` through the project's candidate
    // map, `@hozo/engine/project` (#1674).
    dependencyOverrides: { '@hozo/engine': 'workspace:^' },
    description:
      'Universal video and audio playback with shared controls and platform-owned engines.',
    exports: {
      '.': './dist/index.js',
      './audio': './dist/audio-index.js',
      './captions': './dist/captions-index.js',
      './seek': './dist/seek-index.js',
      './source': './dist/source-index.js',
      './source/expo': './dist/expo-source-index.js',
      './webvtt': './dist/webvtt-index.js',
    },
    native: true,
    peerOverrides: {
      'expo-video': '>=58.0.13 <59',
      'expo-audio': '>=58.0.11 <59',
      'expo-asset': '>=58.0.19 <59',
    },
    peerMetadataOverrides: {
      'expo-video': { optional: true },
      'expo-audio': { optional: true },
      'expo-asset': { optional: true },
    },
    keywords: ['react-native', 'react', 'video', 'audio', 'media', 'expo'],
    // Bootstrap a new manifest here rather than hand-writing generated fields.
    initial: {
      name: '@hozo/media',
      type: 'module',
      description: 'Universal video playback: HTML video on Web and expo-video on Native.',
      scripts: {
        build: 'node ../../scripts/clean-package-dist.mjs && tsc -p .',
        typecheck: 'tsc -p . --noEmit',
        test: 'tsc -p tsconfig.test.json && node --test --test-concurrency=1 .test-build/*.test.js tests/*.test.mjs',
      },
      // The Expo peers are in `peerOverrides`: these apply only before the
      // manifest exists.
      peerDependencies: { react: '^19.0.0', 'react-native': '>=0.87' },
      peerDependenciesMeta: { 'react-native': { optional: true } },
      devDependencies: {
        '@types/node': '26.2.0',
        '@types/react': '^19.2.18',
        '@types/react-dom': '^19.2.4',
        '@types/react-test-renderer': '^19.1.0',
        esbuild: '0.28.2',
        'expo-video': '~57.0.5',
        'expo-audio': '~57.0.5',
        'expo-asset': '~57.0.18',
        'playwright-core': '^1.63.0',
        react: '^19.2.8',
        'react-dom': '^19.2.8',
        'react-native': '^0.87.1',
        'react-test-renderer': '^19.2.8',
      },
    },
  },
  svg: {
    stability: { level: 'stable' },
    exports: { '.': './dist/index.js' },
    native: true,
    // Filter exports existed as stubs in early 15.x. FeComposite and
    // FeDropShadow were implemented in 15.9.0, so >=15 promises too much.
    // https://github.com/software-mansion/react-native-svg/releases/tag/v15.9.0
    // `@shopify/react-native-skia` is optional: only SVGs that use Hozo's 16
    // self-implemented extended filter primitives engage the Skia filter engine.
    peerOverrides: {
      'react-native-svg': '>=15.9.0',
      '@shopify/react-native-skia': '>=1.0.0',
    },
    peerMetadataOverrides: {
      '@shopify/react-native-skia': { optional: true },
    },
    keywords: ['react-native', 'react', 'svg', 'vector', 'graphics'],
  },
  navigation: {
    stability: { level: 'stable' },
    exports: {
      '.': './dist/index.js',
      './typed': './dist/typed.js',
      './next': './dist/next.js',
      './expo-router': './dist/expo-router.js',
      './expo-router/typed': './dist/expo-typed.js',
      './expo-config': './dist/expo-config.js',
      './tanstack-router': './dist/tanstack-router.js',
      './tanstack-router/typed': './dist/tanstack-typed.js',
      './verification': './dist/verification.js',
      './verification/node': './dist/verification-node.js',
      './verification/cli': './dist/verification-cli.js',
      './hozo-links.schema.json': './hozo-links.schema.json',
    },
    // Pure verification data can use the default build everywhere, while
    // the writer is deliberately Node-only. Neither has a `.native` peer.
    noNative: [
      './typed',
      './expo-router/typed',
      './expo-config',
      './tanstack-router/typed',
      './verification',
      './verification/node',
      './verification/cli',
    ],
    files: ['dist', 'hozo-links.schema.json'],
    native: true,
    // Changesets raises the floor but drops the old upper bound. Keep the
    // typed-factory peer on this release without claiming future 1.x APIs.
    peerOverrides: { '@hozo/core': `>=${VERSION} <1` },
    keywords: ['react-native', 'react', 'navigation', 'router', 'deep-linking', 'universal'],
  },
  behaviors: {
    stability: { level: 'stable' },
    exports: {
      '.': './dist/index.js',
      './native': './dist/native.js',
      './pressable-interaction': './dist/pressable-interaction.js',
    },
    noNative: ['./native', './pressable-interaction'],
    native: true,
    keywords: [
      'react-native',
      'behaviors',
      'focus',
      'roving-focus',
      'typeahead',
      'popper',
      'floating-ui',
      'portal',
      'live-region',
    ],
  },
  // The one package with an `android/` directory in its tarball, and the only
  // one whose installation makes an application rebuild. No `native: true`:
  // that flag means "this package has a `.native.js` twin for the react-native
  // condition", and this one has a single entry point that is only ever loaded
  // there. `!android/build` because Gradle writes into the source tree and a
  // published tarball should not carry an emulator's leftovers.
  // `docs/decisions/006-shipping-native-code.md` is why it exists at all.
  native: {
    stability: { level: 'stable' },
    exports: { '.': './dist/index.js' },
    files: ['dist', 'android', '!android/build'],
    keywords: ['react-native', 'accessibility', 'talkback', 'android', 'turbomodule'],
  },
  tailwind: {
    stability: { level: 'stable' },
    dependencyOverrides: { postcss: '^8.5.26' },
    exports: { '.': './dist/index.js' },
    keywords: ['tailwindcss', 'theme', 'design-tokens', 'react-native'],
  },
  vite: {
    stability: { level: 'stable' },
    exports: { '.': './dist/index.js' },
    keywords: ['vite', 'vite-plugin', 'react-native', 'react-native-web'],
  },
  maps: {
    stability: {
      level: 'experimental',
      missing: 'On Android, a control inside a marker does not receive taps yet.',
    },
    // RFC 022 (#2620). Both engines are optional peers: Web draws with
    // `maplibre-gl`, Native with `@maplibre/maplibre-react-native`, and an app
    // installs only the one its platform loads. The style spec is a real
    // dependency because the public types are its types. The Native `Map`
    // resolves its `className` through `@hozo/engine/project`, as media does.
    dependencyOverrides: {
      '@hozo/engine': 'workspace:^',
      '@maplibre/maplibre-gl-style-spec': '^27.1.0',
      '@types/geojson': '^7946.0.16',
    },
    description:
      'Interactive MapLibre maps on Web and Native from one description, with a list a screen reader can walk.',
    exports: { '.': './dist/index.js' },
    native: true,
    // `react-dom` only for the Web `Marker`, which portals into the element
    // maplibre-gl positions.
    peerOverrides: {
      'maplibre-gl': '>=6.21.0 <7',
      'react-dom': '^19.0.0',
      '@maplibre/maplibre-react-native': '>=11.5.2 <12',
    },
    peerMetadataOverrides: {
      'maplibre-gl': { optional: true },
      '@maplibre/maplibre-react-native': { optional: true },
      'react-dom': { optional: true },
    },
    keywords: ['react-native', 'react', 'maps', 'maplibre', 'geojson', 'accessibility'],
    initial: {
      name: '@hozo/maps',
      type: 'module',
      scripts: {
        build: 'node ../../scripts/clean-package-dist.mjs && tsc -p .',
        typecheck: 'tsc -p . --noEmit',
        test: 'tsc -p tsconfig.test.json && node --test --test-concurrency=1 .test-build/*.test.js tests/*.test.mjs',
        'generate:native-style-support': 'node scripts/generate-native-style-support.mjs',
      },
      peerDependencies: { react: '^19.0.0', 'react-native': '>=0.87' },
      peerDependenciesMeta: { 'react-native': { optional: true } },
      devDependencies: {
        '@maplibre/maplibre-react-native': '11.5.2',
        '@types/node': '26.2.0',
        '@types/react': '^19.2.18',
        '@types/react-dom': '^19.2.4',
        esbuild: '0.28.2',
        'maplibre-gl': '6.21.0',
        'playwright-core': '^1.63.0',
        react: '^19.2.8',
        'react-dom': '^19.2.8',
        'react-native': '^0.87.1',
        'react-test-renderer': '^19.2.8',
      },
    },
  },
  'nitro-ui': {
    stability: {
      level: 'experimental',
      missing:
        'Its output is not usable by screen-reader users yet, because NitroUI has no accessibility props.',
    },
    // Experimental (#2611): the Rolldown plugin `nitro-ui-bundler` loads from
    // `app.json`. No peer on NitroUI itself: the plugin only emits imports of
    // `nitro-ui-renderer`, which the app already has.
    description:
      'Experimental: compiles Hozo components for NitroUI (nitro-ui-renderer 0.8.0). Emits no accessibility props yet.',
    exports: { '.': './dist/index.js' },
    keywords: ['nitro-ui', 'rolldown', 'rolldown-plugin', 'react', 'compiler'],
    initial: {
      name: '@hozo/nitro-ui',
      type: 'module',
      scripts: {
        build: 'node ../../scripts/clean-package-dist.mjs && tsc -p .',
        typecheck: 'tsc -p . --noEmit',
        test: 'node --test src/*.test.ts',
      },
      dependencies: { '@hozo/compiler': 'workspace:^' },
      devDependencies: { '@types/node': '26.2.0' },
    },
  },
  next: {
    stability: { level: 'stable' },
    // `loader.js` stays plain JavaScript at the package root: a webpack or
    // Turbopack loader is resolved and executed by the bundler, which is
    // not going to compile it first. `loader.cjs` is the entry `withHozo`
    // registers; see its header for why a CommonJS one.
    // `maplibre-worker-loader.cjs` is the same kind of file, for
    // `@hozo/maps`'s worker.
    exports: { '.': './dist/index.js', './loader': './loader.js' },
    files: ['dist', 'loader.js', 'loader.cjs', 'maplibre-worker-loader.cjs'],
    keywords: ['nextjs', 'next', 'webpack', 'turbopack', 'react-native-web'],
  },
  metro: {
    stability: { level: 'stable' },
    exports: {
      '.': './dist/index.js',
      './config': './dist/config.js',
      './project': './dist/project.js',
    },
    keywords: ['metro', 'react-native', 'expo', 'transformer'],
  },
  cli: {
    stability: { level: 'stable' },
    // `hozo`, the one command (RFC 011). Plain ESM: nothing
    // to build, and each command is imported only when it runs.
    // `@hozo/navigation` is an optional peer: `hozo links` serves projects that
    // already use it, and a required one would pull React into a CLI.
    dependencyOverrides: {
      '@hozo/compiler': 'workspace:^',
      // `hozo show` reads the project's theme the way the audit does.
      '@hozo/tailwind': 'workspace:^',
    },
    peerOverrides: { '@hozo/navigation': 'workspace:^' },
    peerMetadataOverrides: { '@hozo/navigation': { optional: true } },
    description: "The `hozo` command: one entry point for Hozo's command-line tools.",
    exports: { '.': './src/index.mjs' },
    bin: { hozo: './src/cli.mjs' },
    scriptOverrides: { test: 'node --test src/*.test.mjs src/audit/*.test.mjs' },
    excludeMjsTests: true,
    // Native screen siblings are copied as data, never loaded by the CLI.
    files: ['src', 'screens'],
    keywords: ['react-native', 'cli', 'migration', 'audit', 'compiler'],
    initial: {
      name: '@hozo/cli',
      type: 'module',
      devDependencies: { '@hozo/navigation': 'workspace:^' },
    },
  },
  'create-hozo': {
    stability: {
      level: 'experimental',
      missing: 'It is new, and its options and templates are still being settled.',
    },
    // Unscoped so `npm create hozo`, `pnpm create hozo`, `yarn create hozo`,
    // and `bun create hozo` all resolve it (RFC 024). Bundles `templates/`
    // during `build` with zero runtime dependencies.
    packageName: 'create-hozo',
    description: 'Scaffold a new Hozo app in one command (npm create hozo@latest).',
    exports: { '.': './src/index.mjs' },
    bin: { 'create-hozo': './src/cli.mjs' },
    engines: { node: '>=22' },
    excludeMjsTests: true,
    files: ['src', 'templates'],
    keywords: ['hozo', 'create-hozo', 'react-native', 'react', 'scaffold', 'cli', 'template'],
    initial: {
      name: 'create-hozo',
      type: 'module',
      scripts: {
        build: 'node scripts/sync-templates.mjs',
        test: 'node scripts/sync-templates.mjs && node --test --test-concurrency=1 src/*.test.mjs',
      },
    },
  },
  storybook: {
    stability: { level: 'stable' },
    // Same reason as the Next loader: Storybook reads `preset.js` itself.
    exports: { '.': './preset.js', './preset': './preset.js' },
    files: ['dist', 'preset.js'],
    keywords: ['storybook', 'storybook-addon', 'react-native', 'vite'],
  },
}

/** Fields every package gets, identically. */
function shared(name) {
  return {
    version: VERSION,
    license: 'MIT',
    // `workspace:^` rather than `workspace:*` throughout. pnpm turns the
    // first into `^0.1.0` and the second into an exact `0.1.0`; an exact
    // pin means a project holding two Hozo packages one patch apart gets
    // two copies of the compiler, and so two native addons and two caches.
    repository: { type: 'git', url: `git+${REPOSITORY}.git`, directory: `packages/${name}` },
    // The site rather than the package's directory on GitHub: npm already
    // links `repository`, and a reader arriving from the registry wants to
    // know what Hozo is before where its source lives. The crates point at
    // the same page (`Cargo.toml`'s `homepage`).
    homepage: SITE,
    bugs: { url: `${REPOSITORY}/issues` },
    publishConfig: { access: 'public', provenance: true },
  }
}

/**
 * A package's declared entry points plus its generated-code ABI leaves.
 *
 * Read off `src/generated/` by `generated-abi.mjs` rather than listed here:
 * a leaf is a file, and a list beside the files is a second answer to the
 * same question. An owner publishes `./generated/<leaf>`, with a Native
 * condition when the leaf has a `.native.ts` twin. `@hozo/core` publishes
 * the leaves of the owners it depends on, each a one-line forward with no
 * Native twin of its own -- the owner's condition is one hop further in.
 */
function withGeneratedLeaves(name, spec) {
  const facaded = facadedOwners()
  const leaves = generatedLeaves().filter(({ owner }) =>
    name === 'core' ? facaded.has(owner) : owner === name,
  )
  if (leaves.length === 0) return spec
  const exports = { ...spec.exports }
  const noNative = [...(spec.noNative ?? [])]
  for (const { leaf, native } of leaves) {
    const subpath = `./generated/${leaf}`
    exports[subpath] = `./dist/generated/${leaf}.js`
    if (name === 'core' || !native) noNative.push(subpath)
  }
  return { ...spec, exports, noNative }
}

/** The full metadata a package's `package.json` must carry. */
export function metadataFor(name) {
  const declared = PACKAGES[name]
  if (!declared) throw new Error(`no metadata defined for packages/${name}`)
  const spec = withGeneratedLeaves(name, declared)
  const exportsField = {}
  for (const [subpath, target] of Object.entries(spec.exports)) {
    const types = target.replace(/\.js$/, '.d.ts')
    const native = spec.nativeTargets?.[subpath] ?? target.replace(/\.js$/, '.native.js')
    const hasNativeTarget =
      spec.nativeTargets?.[subpath] !== undefined ||
      (spec.native && !spec.noNative?.includes(subpath))
    // The resolver takes the first matching condition, so order is the
    // whole meaning of this map.
    //
    // `types` used to be first, on the reasoning that a `default` ahead of
    // it would win for a TypeScript consumer. True, and it also won over
    // `react-native` -- which is the condition every React Native project
    // is already asking for: `expo/tsconfig.base` and
    // `@react-native/typescript-config` both set `customConditions:
    // ["react-native"]`. So `tsc` on device asked for the native entry
    // point, matched `types`, and was handed the *Web* declarations, for
    // the whole life of the Native backend. Nothing failed loudly: the app
    // bundles and runs correctly either way, because Metro reads this map
    // with its own conditions and never looks at `types` at all.
    //
    // What it cost is in `@hozo/tailwind-conformance/src/class-name-parity.test.ts`
    // and in `packages/engine/src/class-name.native.ts`: a native-only
    // export read as missing, and every native prop type went unchecked --
    // not one of them declared `className`, the prop the whole authoring
    // model is built on.
    //
    // So `react-native` comes first, with `types` of its own inside it.
    // A resolver that doesn't set the condition falls through to exactly
    // the map that was here before.
    exportsField[subpath] = target.startsWith('./dist')
      ? hasNativeTarget
        ? {
            'react-native': { types: native.replace(/\.js$/, '.d.ts'), default: native },
            types,
            default: target,
          }
        : { types, default: target }
      : target
  }
  // An `exports` map is a closed door: every subpath not named in it stops
  // resolving, `./package.json` included. Metro reads it, and so does the
  // native-render harness here -- both broke the moment these packages
  // gained an `exports` field at all. Re-exporting it is the standard
  // answer and costs nothing.
  exportsField['./package.json'] = './package.json'
  const main = spec.exports['.']
  return {
    ...shared(name),
    ...(spec.description ? { description: spec.description } : {}),
    main,
    types: main.startsWith('./dist')
      ? main.replace(/\.js$/, '.d.ts')
      : /\.tsx?$/.test(main)
        ? main
        : undefined,
    exports: exportsField,
    ...(spec.imports ? { imports: spec.imports } : {}),
    ...(spec.bin ? { bin: spec.bin } : {}),
    ...(spec.engines ? { engines: spec.engines } : {}),
    ...(spec.hozo ? { hozo: spec.hozo } : {}),
    // Bundlers cannot cross a package boundary safely until the package says
    // which modules execute work merely by being imported. One explicit
    // runtime exception preserves the Native ambient listeners; every other
    // generated package is side-effect-free, except UI's explicit CSS imports.
    sideEffects: spec.sideEffects ?? false,
    // `src` ships alongside `dist` because the build emits
    // `declarationMap` and `sourceMap`, and a map whose source is absent
    // points nowhere. With it, a stack trace through Hozo lands on the
    // real line and "go to definition" reaches the commented original,
    // which for a compiler is worth the few kilobytes. Tests are excluded
    // by name -- npm honours negations here. Benchmarks follow the same
    // rule: useful in the repository, but not part of the package API.
    files: [
      // Unlike README/LICENSE, npm does not include changelogs implicitly.
      'CHANGELOG.md',
      ...(spec.files ?? ['dist']),
      ...(!spec.files?.includes('src') ? ['src'] : []),
      '!src/**/*.test.ts',
      '!src/**/*.test.tsx',
      ...(spec.excludeMjsTests ? ['!src/**/*.test.mjs'] : []),
      '!src/**/*.bench.ts',
    ],
    keywords: spec.keywords,
  }
}

export const PACKAGE_NAMES = Object.keys(PACKAGES)

/**
 * How far a package can be relied on (RFC 027). Not part of `package.json`:
 * `package-readmes.mjs` shows it.
 */
export function stabilityFor(dir) {
  const { stability, exports } = PACKAGES[dir]
  const problem = stabilityProblem(stability, Object.keys(exports))
  if (problem) throw new Error(`packages/${dir} ${problem}`)
  return stability
}

/** The published npm package name for a directory under `packages/`. */
export function packageNameFor(dir) {
  return PACKAGES[dir]?.packageName ?? `@hozo/${dir}`
}

/** The tarball file prefix `pack-npm.mjs` uses for a directory under `packages/`. */
export function tarballSlugFor(dir) {
  return packageNameFor(dir).replace(/^@/, '').replace('/', '-')
}

/** The order `package.json` keys are written in, for a readable diff. */
const KEY_ORDER = [
  'name',
  'version',
  'description',
  'keywords',
  'license',
  'repository',
  'homepage',
  'bugs',
  'type',
  'main',
  'types',
  'sideEffects',
  'bin',
  'engines',
  'exports',
  'imports',
  'files',
  'publishConfig',
  'scripts',
  'dependencies',
  'peerDependencies',
  'peerDependenciesMeta',
  'devDependencies',
]

function ordered(json) {
  const out = {}
  for (const key of KEY_ORDER) if (key in json) out[key] = json[key]
  for (const key of Object.keys(json)) if (!(key in out)) out[key] = json[key]
  return out
}

/** `package.json` for `name`, with the shared metadata applied. */
export function applyMetadata(name) {
  const file = path.join(root, 'packages', name, 'package.json')
  const json = existsSync(file)
    ? { ...PACKAGES[name].initial, ...JSON.parse(readFileSync(file, 'utf8')) }
    : PACKAGES[name].initial
  if (!json) throw new Error(`No manifest or initial metadata for ${packageNameFor(name)}`)
  // `initial` is only the first manifest. Once one exists its peers win, so a
  // peer range edited in `initial` changes nothing: @hozo/media's expo-video
  // stayed on SDK 57 that way while its other Expo peers moved to 58.
  if (existsSync(file))
    for (const [peer, range] of Object.entries(PACKAGES[name].initial?.peerDependencies ?? {}))
      if ((PACKAGES[name].peerOverrides?.[peer] ?? json.peerDependencies?.[peer]) !== range)
        throw new Error(
          `${packageNameFor(name)}: initial.peerDependencies['${peer}'] is ${range}, but the manifest says ${json.peerDependencies?.[peer]}; initial no longer applies, so put the range in peerOverrides`,
        )
  delete json.private
  const merged = { ...json, ...metadataFor(name) }
  if (PACKAGES[name].initial?.devDependencies) {
    merged.devDependencies = { ...PACKAGES[name].initial.devDependencies, ...json.devDependencies }
  }
  // Pin feature-dependent peers in the generator without taking ownership
  // of unrelated React/platform peer ranges in the same package.
  if (PACKAGES[name].peerOverrides) {
    merged.peerDependencies = { ...json.peerDependencies, ...PACKAGES[name].peerOverrides }
  }
  if (PACKAGES[name].peerMetadataOverrides) {
    merged.peerDependenciesMeta = {
      ...json.peerDependenciesMeta,
      ...PACKAGES[name].peerMetadataOverrides,
    }
  }
  if (PACKAGES[name].dependencyOverrides) {
    merged.dependencies = { ...json.dependencies, ...PACKAGES[name].dependencyOverrides }
  }
  if (PACKAGES[name].scriptOverrides) {
    merged.scripts = { ...json.scripts, ...PACKAGES[name].scriptOverrides }
  }
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key]
  // Workspace dependencies all use the caret protocol; see `shared`.
  for (const field of ['dependencies', 'devDependencies']) {
    for (const [dep, range] of Object.entries(merged[field] ?? {})) {
      if (range.startsWith('workspace:')) merged[field][dep] = 'workspace:^'
    }
  }
  return { file, text: `${JSON.stringify(ordered(merged), null, 2)}\n` }
}

if (import.meta.filename === process.argv[1]) {
  const check = process.argv.includes('--check')
  let drifted = 0
  for (const name of PACKAGE_NAMES) {
    const { file, text } = applyMetadata(name)
    if (check) {
      if (readFileSync(file, 'utf8') !== text) {
        console.error(`drift: packages/${name}/package.json`)
        drifted += 1
      }
    } else {
      writeFileSync(file, text)
    }
  }
  if (check && drifted > 0) {
    console.error(`\n${drifted} package.json out of date. Run: node scripts/package-metadata.mjs`)
    process.exit(1)
  }
  console.log(check ? 'package metadata up to date' : `wrote ${PACKAGE_NAMES.length} package.json`)
}
