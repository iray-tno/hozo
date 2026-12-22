// Cross-platform parity check: feeds the exact same A2UI v1.0 messages through
// the exact same `A2uiSurface` renderer and `hozo-catalog.tsx` compiled for
// both Web (Vite + Chromium) and Native (`transformHozoSource` + real
// `@hozo/ui/src/theme.css` candidate module), asserting matching resolved styles
// and identical dispatched action payloads.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { createCompiler, openCandidateCache } from '@hozo/compiler'
import { loadTheme } from '@hozo/tailwind'
import { build, transformSync } from 'esbuild'
import { chromium } from 'playwright-core'
import React, { act } from 'react'
import { create } from 'react-test-renderer'
import * as classResolverRuntime from '../../../packages/engine/src/generated/class-resolver.ts'
import * as shadowRuntime from '../../../packages/engine/src/generated/shadow-slots.ts'
import * as transformRuntime from '../../../packages/engine/src/generated/transform-slots.ts'
import { transformHozoSource } from '../../../packages/metro/src/transform.ts'
import {
  deploymentStatusV1Messages,
  deploymentStatusV091Messages,
  deploymentUnblockUpdates,
  rollbackFormMessages,
  rollbackFormRejection,
  SURFACE_ID,
} from '../src/fixtures.ts'
import { chartTasks } from './agent-eval-charts.mjs'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const require = createRequire(import.meta.url)
const spikeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = path.resolve(spikeRoot, '..', '..')
const uiRoot = path.join(repoRoot, 'packages', 'ui')
const distDir = path.join(spikeRoot, 'dist')
const filename = (relative) => path.join(repoRoot, relative).replaceAll('\\', '/')

const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))

if (process.env.CI) assert.ok(executablePath, 'CI must run Web vs Native A2UI parity checks')

const flat = (value) => Object.assign({}, ...[value].flat(Infinity).filter(Boolean))

function pxNumber(value) {
  return Number.parseFloat(value)
}

// Compile the exact same `hozo-catalog.tsx` + `@hozo/ui` sources for Native
// using Hozo's real Native compiler and real `@hozo/ui/src/theme.css`.
async function buildNativeCatalogHarness() {
  const theme = await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', uiRoot)
  const compiler = createCompiler(theme)
  const cache = openCandidateCache()
  for (const rel of [
    'packages/ui/src/accordion.tsx',
    'packages/ui/src/button.tsx',
    'packages/ui/src/calendar-day.tsx',
    'packages/ui/src/calendar-look.ts',
    'packages/ui/src/card.tsx',
    'packages/ui/src/date-picker.tsx',
    'packages/ui/src/date-time-picker.tsx',
    'packages/ui/src/dialog.tsx',
    'packages/ui/src/field.tsx',
    'packages/ui/src/input.tsx',
    'packages/ui/src/listbox.tsx',
    'packages/ui/src/native-select.tsx',
    'packages/ui/src/radio.tsx',
    'packages/ui/src/slider.tsx',
    'packages/ui/src/stack.tsx',
    'packages/ui/src/status.tsx',
    'packages/ui/src/tabs.tsx',
    'packages/ui/src/text-area.tsx',
    'packages/ui/src/time-picker.tsx',
    'packages/ui/src/toggle.tsx',
    'packages/a2ui/src/hozo-catalog.tsx',
    'packages/a2ui/src/charts-catalog.tsx',
  ]) {
    cache.scanFile(rel, readFileSync(path.join(repoRoot, rel), 'utf8'), 1)
  }

  const candidateModuleSource = transformSync(cache.renderNativeModule(theme), {
    format: 'cjs',
  }).code
  const candidateMod = { exports: {} }
  new Function('require', 'module', 'exports', candidateModuleSource)(
    (id) => {
      if (id === '@hozo/core/generated/class-resolver') return classResolverRuntime
      if (id === '@hozo/core/generated/shadow-slots') return shadowRuntime
      if (id === '@hozo/core/generated/transform-slots') return transformRuntime
      if (id === 'react-native') return { I18nManager: { isRTL: false } }
      // The theme pairs tokens; this harness stays in light mode, as
      // `useHozoDark` does below.
      if (id === '@hozo/core/generated/scheme-classes')
        return { hozoSchemeClasses: (light) => light }
      throw new Error(`Unexpected generated candidate import: ${id}`)
    },
    candidateMod,
    candidateMod.exports,
  )
  const hozoClasses = candidateMod.exports.hozoClasses

  const announcements = []
  const scheme = { dark: false }
  const NativeView = (props) => React.createElement('NativeView', props, props.children)
  const NativeText = (props) => React.createElement('NativeText', props, props.children)
  const NativeAnimatedView = (props) =>
    React.createElement('NativeAnimatedView', props, props.children)
  const nativeAnimated = {
    createAnimatedComponent: (Component) => Component,
    View: NativeAnimatedView,
    Value: class {
      constructor(value) {
        this.value = value
        this._listeners = new Map()
        this._nextId = 1
      }
      setValue(value) {
        this.value = value
        for (const cb of this._listeners.values()) cb({ value })
      }
      addListener(cb) {
        const id = String(this._nextId++)
        this._listeners.set(id, cb)
        return id
      }
      removeListener(id) {
        this._listeners.delete(id)
      }
      interpolate({ inputRange, outputRange }) {
        return this.value <= inputRange[0] ? outputRange[0] : outputRange[outputRange.length - 1]
      }
    },
    timing: (value, config) => ({
      start: (done) => {
        value.setValue(config.toValue)
        done?.({ finished: true })
      },
      stop: () => {},
    }),
    parallel: (animations) => ({
      start: (done) => {
        for (const a of animations) a.start()
        done?.({ finished: true })
      },
      stop: () => {
        for (const a of animations) a.stop()
      },
    }),
  }
  const NativePressable = ({ children, style, disabled, ...props }) => {
    const state = { pressed: false }
    return React.createElement(
      'NativePressable',
      {
        ...props,
        disabled,
        onPress: disabled ? undefined : props.onPress,
        style: typeof style === 'function' ? style(state) : style,
      },
      typeof children === 'function' ? children(state) : children,
    )
  }

  const bundled = await build({
    stdin: {
      contents: `
        export { hozoUiCatalog } from ${JSON.stringify(filename('packages/a2ui/src/hozo-catalog.tsx'))}
        export { hozoChartsCatalog } from ${JSON.stringify(filename('packages/a2ui/src/charts-catalog.tsx'))}
      `,
      resolveDir: repoRoot,
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    packages: 'external',
    plugins: [
      {
        name: 'hozo-native-a2ui',
        setup(builder) {
          builder.onResolve({ filter: /^@hozo\/charts$/ }, () => ({
            path: filename('packages/charts/dist/index.native.js'),
          }))
          builder.onResolve({ filter: /^@hozo\/semantics$/ }, () => ({
            path: filename('packages/semantics/src/index.native.tsx'),
          }))
          builder.onResolve({ filter: /^@hozo\/ui$/ }, () => ({
            path: 'hozo-ui-subset',
            namespace: 'hozo-ui-subset',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'hozo-ui-subset' }, () => ({
            contents: [
              `export { HozoAccordion as Accordion } from ${JSON.stringify(filename('packages/ui/src/accordion.tsx'))};`,
              `export { HozoButton as Button } from ${JSON.stringify(filename('packages/ui/src/button.tsx'))};`,
              `export { HozoCard as Card } from ${JSON.stringify(filename('packages/ui/src/card.tsx'))};`,
              `export { HozoDatePicker as DatePicker } from ${JSON.stringify(filename('packages/ui/src/date-picker.tsx'))};`,
              `export { HozoDateTimePicker as DateTimePicker } from ${JSON.stringify(filename('packages/ui/src/date-time-picker.tsx'))};`,
              `export { Dialog } from ${JSON.stringify(filename('packages/ui/src/dialog.tsx'))};`,
              `export { HozoStack as Stack } from ${JSON.stringify(filename('packages/ui/src/stack.tsx'))};`,
              `export { HozoAlert as Alert, HozoBadge as Badge } from ${JSON.stringify(filename('packages/ui/src/status.tsx'))};`,
              `export { HozoField as Field } from ${JSON.stringify(filename('packages/ui/src/field.tsx'))};`,
              `export { HozoInput as Input } from ${JSON.stringify(filename('packages/ui/src/input.tsx'))};`,
              `export { HozoListbox as Listbox } from ${JSON.stringify(filename('packages/ui/src/listbox.tsx'))};`,
              `export { HozoNativeSelect as NativeSelect } from ${JSON.stringify(filename('packages/ui/src/native-select.tsx'))};`,
              `export { NumberInput } from ${JSON.stringify(filename('packages/ui/src/number-input.tsx'))};`,
              `export { Progress, Spinner } from ${JSON.stringify(filename('packages/ui/src/progress.tsx'))};`,
              `export { HozoRadioGroup as RadioGroup } from ${JSON.stringify(filename('packages/ui/src/radio.tsx'))};`,
              `export { HozoSlider as Slider } from ${JSON.stringify(filename('packages/ui/src/slider.tsx'))};`,
              `export { HozoCheckbox as Checkbox, HozoSwitch as Switch } from ${JSON.stringify(filename('packages/ui/src/toggle.tsx'))};`,
              `export { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from ${JSON.stringify(filename('packages/ui/src/table.tsx'))};`,
              `export { HozoTabs as Tabs } from ${JSON.stringify(filename('packages/ui/src/tabs.tsx'))};`,
              `export { HozoTextArea as TextArea } from ${JSON.stringify(filename('packages/ui/src/text-area.tsx'))};`,
              `export { HozoTimePicker as TimePicker } from ${JSON.stringify(filename('packages/ui/src/time-picker.tsx'))};`,
            ].join('\n'),
            loader: 'ts',
            resolveDir: repoRoot,
          }))
          // Markdown, which draws A2UI's `Text` (#2566), and its parser.
          builder.onResolve({ filter: /^@hozo\/ui\/markdown$/ }, () => ({
            path: filename('packages/ui/src/markdown.tsx'),
          }))
          builder.onResolve({ filter: /^marked$/ }, () => ({
            path: createRequire(filename('packages/ui/package.json')).resolve('marked'),
          }))
          // The code block's lines, from source, as Metro would resolve them.
          builder.onResolve(
            { filter: /^@hozo\/typography\/code\/(model|lines\/native)$/ },
            ({ path: specifier }) => ({
              path: filename(
                specifier.endsWith('model')
                  ? 'packages/typography/src/code/model.ts'
                  : 'packages/typography/src/code-lines.native.tsx',
              ),
            }),
          )
          builder.onResolve({ filter: /^@hozo\/primitives$/ }, () => ({
            path: 'hozo-primitives-subset',
            namespace: 'hozo-primitives-subset',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'hozo-primitives-subset' }, () => ({
            // The semantics barrel used for Badge also loads Breadcrumb, which imports Link.
            contents: [
              `export { Button, Link, Text, View } from ${JSON.stringify(filename('packages/primitives/src/foundation.native.tsx'))};`,
              `export { HozoTextInput as TextInput } from ${JSON.stringify(filename('packages/primitives/src/text-input.native.tsx'))};`,
            ].join('\n'),
            loader: 'ts',
            resolveDir: repoRoot,
          }))
          builder.onResolve({ filter: /^@hozo\/patterns$/ }, () => ({
            path: 'hozo-patterns-subset',
            namespace: 'hozo-patterns-subset',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'hozo-patterns-subset' }, () => ({
            contents: [
              `export { HozoAccordion as Accordion } from ${JSON.stringify(filename('packages/patterns/src/accordion.native.tsx'))};`,
              `export { HozoAlert as Alert } from ${JSON.stringify(filename('packages/patterns/src/alert.native.tsx'))};`,
              `export { Dialog } from ${JSON.stringify(filename('packages/patterns/src/dialog.native.tsx'))};`,
              `export { HozoListbox as Listbox } from ${JSON.stringify(filename('packages/patterns/src/listbox.native.tsx'))};`,
              `export { HozoRadioGroup as RadioGroup } from ${JSON.stringify(filename('packages/patterns/src/radio.native.tsx'))};`,
              `export { HozoSlider as Slider } from ${JSON.stringify(filename('packages/patterns/src/slider.native.tsx'))};`,
              `export { HozoCheckbox as Checkbox, HozoSwitch as Switch } from ${JSON.stringify(filename('packages/patterns/src/toggle.native.tsx'))};`,
              `export { HozoTabs as Tabs } from ${JSON.stringify(filename('packages/patterns/src/tabs.native.tsx'))};`,
              `export { CodeBlock } from ${JSON.stringify(filename('packages/patterns/src/code-block.native.tsx'))};`,
            ].join('\n'),
            loader: 'ts',
            resolveDir: repoRoot,
          }))
          builder.onResolve({ filter: /^@hozo\/form$/ }, () => ({
            path: 'hozo-form-subset',
            namespace: 'hozo-form-subset',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'hozo-form-subset' }, () => ({
            contents: [
              `export { HozoDatePicker as DatePicker } from ${JSON.stringify(filename('packages/form/src/date-picker.native.tsx'))};`,
              `export { HozoDateTimePicker as DateTimePicker } from ${JSON.stringify(filename('packages/form/src/date-time-picker.native.tsx'))};`,
              `export { Field } from ${JSON.stringify(filename('packages/form/src/field.native.tsx'))};`,
              `export { useInputGroupField } from ${JSON.stringify(filename('packages/form/src/input-group-context.ts'))};`,
              `export { HozoNativeSelect as NativeSelect } from ${JSON.stringify(filename('packages/form/src/native-select.native.tsx'))};`,
              `export { HozoTextArea as TextArea } from ${JSON.stringify(filename('packages/form/src/text-area.native.tsx'))};`,
              `export { HozoTimePicker as TimePicker } from ${JSON.stringify(filename('packages/form/src/time-picker.native.tsx'))};`,
            ].join('\n'),
            loader: 'ts',
            resolveDir: repoRoot,
          }))
          builder.onResolve({ filter: /^@hozo\/behaviors\/native$/ }, () => ({
            path: filename('packages/behaviors/src/native.ts'),
          }))
          builder.onResolve({ filter: /^@hozo\/behaviors$/ }, () => ({
            path: 'hozo-behaviors-subset',
            namespace: 'hozo-behaviors-subset',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'hozo-behaviors-subset' }, () => ({
            contents: [
              `export { useHozoI18n, useHozoMessage } from ${JSON.stringify(filename('packages/behaviors/src/i18n.ts'))};`,
              `export { hozoTextChildren } from ${JSON.stringify(filename('packages/behaviors/src/text-child.native.tsx'))};`,
              `export { useAnnounce } from ${JSON.stringify(filename('packages/behaviors/src/live-region.native.tsx'))};`,
              `export { shouldRestoreFocus } from ${JSON.stringify(filename('packages/behaviors/src/focus-scope.native.tsx'))};`,
            ].join('\n'),
            loader: 'ts',
            resolveDir: repoRoot,
          }))
          builder.onResolve({ filter: /^@hozo\/behaviors\/pressable-interaction$/ }, () => ({
            path: filename('packages/behaviors/src/pressable-interaction.ts'),
          }))
          builder.onResolve({ filter: /^@hozo\/engine\/navigation$/ }, () => ({
            path: filename('packages/engine/src/navigation-entry.native.ts'),
          }))
          builder.onResolve({ filter: /^@hozo\/engine$/ }, () => ({
            path: filename('packages/engine/src/index.ts'),
          }))
          builder.onResolve({ filter: /^@hozo\/core$/ }, () => ({
            path: 'hozo-core-subset',
            namespace: 'hozo-core-subset',
          }))
          builder.onLoad({ filter: /.*/, namespace: 'hozo-core-subset' }, () => ({
            contents: [
              `export { cx } from ${JSON.stringify(filename('packages/engine/src/cx.ts'))};`,
              `export { Badge, Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from ${JSON.stringify(filename('packages/semantics/src/index.native.tsx'))};`,
              // What NumberInput and Progress read their strings and field from.
              `export { hozoMessages, useHozoI18n } from ${JSON.stringify(filename('packages/behaviors/src/i18n.ts'))};`,
              `export { TextInput } from ${JSON.stringify(filename('packages/primitives/src/foundation.native.tsx'))};`,
              `export { View, Text } from 'react-native';`,
              // What Markdown draws with.
              `export { List, ListItem, Separator } from ${JSON.stringify(filename('packages/semantics/src/elements.native.tsx'))};`,
              `export { Code, Del, Emphasis, Heading, LineBreak, NoBreak, Paragraph, Strong } from ${JSON.stringify(filename('packages/typography/src/text.native.tsx'))};`,
              // A2UI passes no `onLinkPress`, so no link is drawn; Markdown
              // still imports it.
              `export { HozoLink as Link } from ${JSON.stringify(filename('packages/primitives/src/link.native.tsx'))};`,
            ].join('\n'),
            loader: 'ts',
            resolveDir: repoRoot,
          }))
          builder.onResolve(
            {
              filter:
                /^@hozo\/(?:core|engine)\/generated\/(text-inheritance-protocol|text-size-context|native-collection|interactive|authored-edges|class-resolver|gap-styles|shadow-slots|spread-styles|transform-slots)$/,
            },
            ({ path: specifier }) => ({
              path: filename(`packages/engine/src/generated/${specifier.split('/').at(-1)}.ts`),
            }),
          )
          builder.onResolve({ filter: /^@hozo\/(?:core|semantics)\/generated\/badge$/ }, () => ({
            path: filename('packages/semantics/src/generated/badge.native.ts'),
          }))
          builder.onResolve(
            {
              filter:
                /^@hozo\/(?:core|patterns)\/generated\/(avatar|chip|color-picker|combobox|command-palette|dialog|listbox|menu|otp-input|pagination|stepper|windowed-table)$/,
            },
            ({ path: specifier }) => {
              const leaf = specifier.split('/').at(-1)
              const nativePath = filename(`packages/patterns/src/generated/${leaf}.native.ts`)
              return {
                path: existsSync(nativePath)
                  ? nativePath
                  : filename(`packages/patterns/src/generated/${leaf}.ts`),
              }
            },
          )
          builder.onResolve(
            {
              filter:
                /^@hozo\/(?:core|primitives)\/generated\/(button-props|pressable|view|link|text|text-input|text-size|spaced|native-disabled|inherited-leaves)$/,
            },
            ({ path: specifier }) => {
              const leaf = specifier.split('/').at(-1)
              const nativePath = filename(`packages/primitives/src/generated/${leaf}.native.ts`)
              return {
                path: existsSync(nativePath)
                  ? nativePath
                  : filename(`packages/primitives/src/generated/${leaf}.ts`),
              }
            },
          )
          builder.onResolve({ filter: /(?:^|\/)candidates\.native\.js$/ }, () => ({
            path: '@hozo/engine/project',
            external: true,
          }))
          builder.onLoad(
            {
              filter:
                /[/\\](?:ui[/\\]src[/\\](?:accordion|button|calendar-day|card|code-block|date-picker|date-time-picker|dialog|field|input|listbox|markdown|native-select|radio|slider|stack|status|tabs|text-area|time-picker|toggle)|a2ui[/\\]src[/\\](?:hozo|charts)-catalog)\.tsx$/,
            },
            ({ path: file }) => ({
              // Null for a module with nothing to compile, such as `field.tsx`.
              contents:
                transformHozoSource(readFileSync(file, 'utf8'), file, repoRoot, compiler) ??
                readFileSync(file, 'utf8'),
              loader: 'tsx',
              resolveDir: path.dirname(file),
            }),
          )
        },
      },
    ],
  })

  const mod = { exports: {} }
  new Function('require', 'module', 'exports', bundled.outputFiles[0].text)(
    (name) => {
      if (name === 'react-native') {
        return {
          View: NativeView,
          Text: NativeText,
          Pressable: NativePressable,
          ScrollView: (props) => React.createElement('NativeScrollView', props, props.children),
          Modal: ({ visible, children, ...props }) =>
            visible ? React.createElement('NativeModal', { visible, ...props }, children) : null,
          ActionSheetIOS: { showActionSheetWithOptions: () => {} },
          PanResponder: { create: (config) => ({ panHandlers: config }) },
          TextInput: (props) => React.createElement('NativeTextInput', props),
          Animated: nativeAnimated,
          Easing: {
            linear: (v) => v,
            ease: (v) => v,
            in: (fn) => fn,
            out: (fn) => fn,
            inOut: (fn) => fn,
          },
          Platform: { OS: 'android' },
          useColorScheme: () => 'light',
          AppState: {
            addEventListener: () => ({ remove: () => {} }),
          },
          findNodeHandle: (target) => (target ? 1 : null),
          AccessibilityInfo: {
            isScreenReaderEnabled: async () => true,
            isReduceMotionEnabled: async () => true,
            addEventListener: () => ({ remove() {} }),
            announceForAccessibility: (msg) => announcements.push(msg),
            setAccessibilityFocus: () => {},
          },
          I18nManager: { isRTL: false },
          StyleSheet: { flatten: flat, create: (styles) => styles },
        }
      }
      if (
        name === '@hozo/core/generated/environment' ||
        name === '@hozo/engine/generated/environment'
      ) {
        return {
          // A real hook, as on a device: a call React cannot track has to fail here.
          useHozoDark: () => React.useState(scheme.dark)[0],
          useHozoEnvironment: () => false,
          useHozoViewport: () => ({ width: 400, height: 800 }),
        }
      }
      if (name === '@hozo/core/generated/scheme-classes') {
        return {
          useHozoClasses: (classes) => {
            React.useState(false)
            return classes
          },
        }
      }
      if (name === '@hozo/svg') {
        // Keep the real Native chart layout; only its final drawing hosts are strings.
        return Object.fromEntries(
          ['Circle', 'Defs', 'G', 'Line', 'Path', 'Pattern', 'Rect', 'Svg', 'SvgText'].map(
            (tag) => [tag, tag],
          ),
        )
      }
      if (name === '@hozo/engine/project') {
        return { hozoClasses, hozoClassTransitions: {}, hozoPreflight: {} }
      }
      if (name === '@hozo/core/generated/animated' || name === '@hozo/engine/generated/animated') {
        return {
          HozoAnimated: NativeView,
          PresenceContext: React.createContext(null),
        }
      }
      if (name === 'react' || name === 'react/jsx-runtime' || name === 'zod') return require(name)
      throw new Error(`Unexpected external require in Native harness: ${name}`)
    },
    mod,
    mod.exports,
  )

  const tokenHex = (token) =>
    theme.colors.find((entry) => entry.token === token)?.hex?.toLowerCase()
  const darkTokenHex = (token) =>
    theme.colors.find((entry) => entry.token === token)?.dark?.hex?.toLowerCase()
  return { ...mod.exports, tokenHex, darkTokenHex, scheme, announcements }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
}

let server
let baseUrl
let browser
let nativeHarness

before(async () => {
  nativeHarness = await buildNativeCatalogHarness()
  if (executablePath && existsSync(path.join(distDir, 'index.html'))) {
    server = createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0]
      const target = path.join(distDir, clean === '/' ? 'index.html' : clean)
      if (!target.startsWith(distDir) || !existsSync(target)) {
        res.statusCode = 404
        res.end('Not found')
        return
      }
      res.setHeader('Content-Type', MIME[path.extname(target)] ?? 'application/octet-stream')
      res.end(readFileSync(target))
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
    })
  }
})

after(async () => {
  await browser?.close()
  if (server) await new Promise((resolve) => server.close(resolve))
})

// Replay the three Haiku chart answers without calling a model in CI.
// Donut is a fourth renderer case, not a fourth model answer.
for (const task of chartTasks.filter((t) => t.arm === 'chart')) {
  const { kind, title, before, update } = task
  for (const variant of kind === 'PieChart' ? ['pie', 'donut'] : [undefined]) {
    test(`Chart answers: ${variant ?? kind} follows /rows on Web and Native`, async () => {
      const category = {
        key: 'name',
        label: { BarChart: 'City', LineChart: 'Month', PieChart: 'Channel' }[kind],
      }
      const value = { key: 'orders', label: 'Orders' }
      const root = {
        id: 'root',
        component: kind,
        title,
        rows: { '@path': '/rows' },
        ...(variant ? { category, value, variant } : { x: category, series: [value] }),
      }
      const answer = {
        version: '1.0',
        updateComponents: { surfaceId: SURFACE_ID, components: [root] },
      }
      if (browser) {
        const page = await browser.newPage()
        try {
          await page.goto(baseUrl)
          await page.waitForFunction(() => Boolean(window.__a2uiSpike))
          assert.deepEqual(
            await page.evaluate((msgs) => window.__a2uiSpike.load(msgs), [...before, answer]),
            [],
          )
          await task.check({ page }, [answer])
        } finally {
          await page.close()
        }
      }
      const store = createA2uiStore({ catalogs: [nativeHarness.hozoChartsCatalog] })
      assert.deepEqual(store.processMessages([...before, answer]), [])
      let tree
      await act(async () => {
        tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
      })
      const views = () => tree.root.findAllByType('NativeView')
      const plot = () => views().find((node) => node.props.accessibilityRole === 'adjustable')
      try {
        assert.equal(plot().props.accessibilityLabel, title)
        await act(async () => plot().props.onLayout({ nativeEvent: { layout: { width: 320 } } }))
        for (const rows of [before[0].createSurface.dataModel.rows, update.updateDataModel.value]) {
          if (rows === update.updateDataModel.value) {
            await act(async () => {
              assert.deepEqual(store.processMessage(update), [])
            })
          }
          const svg = plot().findByType('Svg')
          const paths = svg.findAllByType('Path').map((p) => p.props.d)
          if (kind === 'LineChart') {
            assert.equal(paths.length, 1)
            assert.equal(paths[0].split('L').length, rows.length)
          } else {
            assert.equal(paths.length, rows.length)
            if (variant) {
              for (const path of paths)
                assert.equal(path.split('A').length - 1, variant === 'pie' ? 1 : 2)
            }
          }
          const cells = views().filter(
            (n) =>
              n.props.accessibilityCollectionItem?.columnIndex === 1 &&
              n.props.accessibilityCollectionItem.rowIndex > 0,
          )
          assert.deepEqual(
            cells.map((c) => c.props.accessibilityLabel),
            rows.map(({ orders }) =>
              variant ? `Orders, ${orders} (${orders}%)` : `Orders, ${orders}`,
            ),
          )
        }
        await act(async () =>
          plot().props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }),
        )
        const first = update.updateDataModel.value[0]
        const amount = variant ? '75 (75%)' : '75'
        assert.equal(plot().props.accessibilityLabel, `${title}, ${first.name}. Orders: ${amount}.`)
      } finally {
        await act(async () => tree.unmount())
      }
    })
  }
}

// An SVG's `currentColor` is black on Native whatever is around the chart, so
// the axes take the frame's text colour, in the scheme the frame is drawn in.
test("A Native chart's title and axes are drawn in the theme's text colours", async () => {
  const { before } = chartTasks.find((t) => t.arm === 'chart' && t.kind === 'BarChart')
  const root = {
    id: 'root',
    component: 'BarChart',
    title: 'Orders by city',
    rows: { '@path': '/rows' },
    x: { key: 'name', label: 'City' },
    series: [{ key: 'orders', label: 'Orders' }],
  }
  for (const [dark, hex] of [
    [false, nativeHarness.tokenHex],
    [true, nativeHarness.darkTokenHex],
  ]) {
    nativeHarness.scheme.dark = dark
    const store = createA2uiStore({ catalogs: [nativeHarness.hozoChartsCatalog] })
    const answer = { surfaceId: SURFACE_ID, components: [root] }
    assert.deepEqual(
      store.processMessages([...before, { version: '1.0', updateComponents: answer }]),
      [],
    )
    let tree
    await act(async () => {
      tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
    })
    try {
      const plot = tree.root
        .findAllByType('NativeView')
        .find((node) => node.props.accessibilityRole === 'adjustable')
      await act(async () => plot.props.onLayout({ nativeEvent: { layout: { width: 320 } } }))
      const fills = plot.findAllByType('SvgText').map((node) => node.props.fill)
      assert.ok(fills.length > 0, 'the chart draws axis labels')
      assert.ok(hex('hozo-text-body'), 'the theme pairs the body tone')
      assert.deepEqual([...new Set(fills)], [hex('hozo-text-body')])
      const heading = tree.root
        .findAllByType('NativeText')
        .find((node) => node.findAll((n) => n.children.includes('Orders by city')).length > 0)
      assert.equal(flat(heading.props.style).color, hex('hozo-text'))
    } finally {
      await act(async () => tree.unmount())
      nativeHarness.scheme.dark = false
    }
  }
})

function extractNativeMeasurements(tree) {
  const views = tree.root.findAllByType('NativeView')
  const texts = tree.root.findAllByType('NativeText')
  const buttons = tree.root.findAllByType('NativePressable')

  const textOf = (node) => {
    const collect = (child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child)
      if (!child || typeof child !== 'object') return ''
      if (Array.isArray(child.children)) return child.children.map(collect).join('')
      return ''
    }
    return collect(node)
  }

  const card = views[0]
  const rootStack = views[1]
  const alertView = views.find((v) => v.props.accessibilityLiveRegion === 'polite')
  const actionsRow = views.find((v) => flat(v.props.style).flexDirection === 'row')
  const approve = buttons.find((b) => textOf(b) === 'Approve release')
  const rollback = buttons.find((b) => textOf(b) === 'Rollback')
  const heading = texts.find((t) => textOf(t) === 'Release 0.5.2 Ready Check')
  const summary = texts.find(
    (t) => textOf(t) === 'Waiting for the final browser check before promotion.',
  )
  const checkItem = texts.find((t) => textOf(t) === 'lint: passed')

  const cardStyle = flat(card.props.style)
  const rootStackStyle = flat(rootStack.props.style)
  const alertStyle = flat(alertView.props.style)
  const alertTextStyle = flat(alertView.findAllByType('NativeText')[0].props.style)
  const actionsRowStyle = flat(actionsRow.props.style)
  const approveStyle = flat(approve.props.style)
  const approveTextStyle = flat(approve.findAllByType('NativeText')[0].props.style)
  const rollbackStyle = flat(rollback.props.style)
  const rollbackTextStyle = flat(rollback.findAllByType('NativeText')[0].props.style)
  const headingStyle = flat(heading.props.style)
  const summaryStyle = flat(summary.props.style)
  const checkItemStyle = flat(checkItem.props.style)

  return {
    card: {
      backgroundColor: cardStyle.backgroundColor?.toLowerCase(),
      borderColor: cardStyle.borderColor?.toLowerCase(),
      paddingTop: cardStyle.paddingTop,
      borderRadius: cardStyle.borderRadius,
    },
    rootStack: {
      flexDirection: rootStackStyle.flexDirection,
      gap: rootStackStyle.rowGap ?? rootStackStyle.gap,
    },
    actionsRow: {
      flexDirection: actionsRowStyle.flexDirection,
      gap: actionsRowStyle.columnGap ?? actionsRowStyle.gap,
    },
    alert: {
      backgroundColor: alertStyle.backgroundColor?.toLowerCase(),
      borderColor: alertStyle.borderColor?.toLowerCase(),
      color: alertTextStyle.color?.toLowerCase(),
      paddingTop: alertStyle.paddingTop,
      paddingLeft:
        alertStyle.paddingStart ?? alertStyle.paddingLeft ?? alertStyle.paddingHorizontal,
      liveRegion: alertView.props.accessibilityLiveRegion,
    },
    approve: {
      disabled: Boolean(approve.props.disabled),
      accessibilityLabel: approve.props.accessibilityLabel,
      backgroundColor: approveStyle.backgroundColor?.toLowerCase(),
      color: approveTextStyle.color?.toLowerCase(),
      paddingTop: approveStyle.paddingTop ?? approveStyle.paddingVertical,
      paddingLeft:
        approveStyle.paddingStart ?? approveStyle.paddingLeft ?? approveStyle.paddingHorizontal,
      borderRadius: approveStyle.borderRadius,
    },
    rollback: {
      disabled: Boolean(rollback.props.disabled),
      backgroundColor: rollbackStyle.backgroundColor?.toLowerCase(),
      color: rollbackTextStyle.color?.toLowerCase(),
      paddingTop: rollbackStyle.paddingTop ?? rollbackStyle.paddingVertical,
      paddingLeft:
        rollbackStyle.paddingStart ?? rollbackStyle.paddingLeft ?? rollbackStyle.paddingHorizontal,
      borderRadius: rollbackStyle.borderRadius,
    },
    heading: {
      color: headingStyle.color?.toLowerCase(),
      fontSize: headingStyle.fontSize,
      fontWeight: String(headingStyle.fontWeight),
    },
    summary: {
      color: summaryStyle.color?.toLowerCase(),
      fontSize: summaryStyle.fontSize,
      fontWeight: String(summaryStyle.fontWeight),
    },
    checkItem: {
      color: checkItemStyle.color?.toLowerCase(),
      fontSize: checkItemStyle.fontSize,
      fontWeight: String(checkItemStyle.fontWeight),
    },
    approveNode: approve,
    rollbackNode: rollback,
  }
}

test('Native compiled catalog renders A2UI v1.0 and v0.9.1 with real theme tokens, reactive updates, and actions', async (t) => {
  assert.equal(typeof globalThis.HTMLElement, 'undefined')
  assert.equal(typeof globalThis.document, 'undefined')

  for (const [label, messages] of [
    ['1.0', deploymentStatusV1Messages],
    ['v0.9.1', deploymentStatusV091Messages],
  ]) {
    const actions = []
    const store = createA2uiStore({
      catalogs: [nativeHarness.hozoUiCatalog],
      onAction: (msg) => actions.push(msg),
      now: () => '2026-11-25T00:00:00.000Z',
    })
    assert.deepEqual(store.processMessages(messages), [], `${label}: messages accepted`)

    let tree
    await act(() => {
      tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
    })
    t.after(async () => {
      await act(() => tree.unmount())
    })

    const locked = extractNativeMeasurements(tree)
    assert.equal(locked.card.backgroundColor, nativeHarness.tokenHex('hozo-surface'))
    assert.equal(locked.card.borderColor, nativeHarness.tokenHex('hozo-border'))
    assert.equal(locked.card.paddingTop, 24)
    assert.equal(locked.rootStack.flexDirection, 'column')
    assert.equal(locked.rootStack.gap, 16)
    assert.equal(locked.actionsRow.flexDirection, 'row')
    assert.equal(locked.actionsRow.gap, 8)
    assert.equal(locked.alert.backgroundColor, nativeHarness.tokenHex('hozo-danger-subtle'))
    assert.equal(locked.alert.borderColor, nativeHarness.tokenHex('hozo-danger'))
    assert.equal(locked.alert.color, nativeHarness.tokenHex('hozo-danger-text'))
    assert.equal(locked.alert.liveRegion, 'polite')
    assert.equal(locked.approve.disabled, true)
    assert.equal(locked.approve.accessibilityLabel, 'Approve release 0.5.2 for production')
    assert.equal(locked.approve.backgroundColor, nativeHarness.tokenHex('hozo-surface-raised'))
    assert.equal(locked.approve.color, nativeHarness.tokenHex('hozo-text-subtle'))
    assert.equal(locked.rollback.backgroundColor, nativeHarness.tokenHex('hozo-danger'))
    assert.equal(locked.rollback.color, nativeHarness.tokenHex('hozo-on-danger'))

    // Live in-place `updateDataModel` unblocks Approve button: `disabled` flips
    // to false and both background (`hozo-accent`) and label (`hozo-on-accent`)
    // update on the already-mounted Native tree (#2273 / #2284).
    await act(() => {
      assert.deepEqual(store.processMessages(deploymentUnblockUpdates), [])
    })
    const unlocked = extractNativeMeasurements(tree)
    assert.equal(unlocked.approve.disabled, false)
    assert.equal(unlocked.approve.backgroundColor, nativeHarness.tokenHex('hozo-accent'))
    assert.equal(unlocked.approve.color, nativeHarness.tokenHex('hozo-on-accent'))

    await act(() => {
      unlocked.approveNode.props.onPress()
      unlocked.rollbackNode.props.onPress()
    })
    assert.equal(actions.length, 2)
    assert.equal(actions[0].action.name, 'approve_release')
    assert.deepEqual(actions[0].action.context, { version: '0.5.2', environment: 'production' })
    assert.equal(actions[1].action.name, 'rollback_release')
  }
})

test('Web Chromium and Native produce matching resolved styles and identical A2UI action payloads', {
  skip: !executablePath,
}, async (t) => {
  // 1. Native run (locked -> live in-place unblock -> press both buttons)
  const nativeActions = []
  const store = createA2uiStore({
    catalogs: [nativeHarness.hozoUiCatalog],
    onAction: (msg) => nativeActions.push(msg),
    now: () => '2026-11-25T00:00:00.000Z',
  })
  store.processMessages(deploymentStatusV1Messages)
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(async () => {
    await act(() => tree.unmount())
  })
  const nativeLocked = extractNativeMeasurements(tree)
  await act(() => {
    store.processMessages(deploymentUnblockUpdates)
  })
  const nativeUnlocked = extractNativeMeasurements(tree)
  await act(() => {
    nativeUnlocked.approveNode.props.onPress()
    nativeUnlocked.rollbackNode.props.onPress()
  })

  // 2. Web Chromium run on the exact same A2UI v1.0 messages
  const page = await browser.newPage()
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => Boolean(window.__a2uiSpike))

    const readWeb = () =>
      page.evaluate(() => {
        const root = document.getElementById('root')
        const card = root.firstElementChild
        const rootStack = card.firstElementChild
        const alertEl = root.querySelector('[role="status"]')
        const buttons = Array.from(root.querySelectorAll('button'))
        const approve = buttons[0]
        const rollback = buttons[1]
        const actionsRow = approve.parentElement
        const heading = Array.from(root.querySelectorAll('p, span')).find(
          (el) => el.textContent === 'Release 0.5.2 Ready Check',
        )
        const summary = Array.from(root.querySelectorAll('p, span')).find(
          (el) => el.textContent === 'Waiting for the final browser check before promotion.',
        )
        const checkItem = Array.from(root.querySelectorAll('p, span')).find(
          (el) => el.textContent === 'lint: passed',
        )

        const cs = (el) => getComputedStyle(el)
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        const toHex = (cssColor) => {
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = cssColor
          ctx.fillRect(0, 0, 1, 1)
          const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
          return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
        }
        return {
          card: {
            backgroundColor: toHex(cs(card).backgroundColor),
            borderColor: toHex(cs(card).borderTopColor),
            paddingTop: cs(card).paddingTop,
            borderRadius: cs(card).borderTopLeftRadius,
          },
          rootStack: {
            flexDirection: cs(rootStack).flexDirection,
            gap: cs(rootStack).rowGap,
          },
          actionsRow: {
            flexDirection: cs(actionsRow).flexDirection,
            gap: cs(actionsRow).columnGap,
          },
          alert: {
            backgroundColor: toHex(cs(alertEl).backgroundColor),
            borderColor: toHex(cs(alertEl).borderTopColor),
            color: toHex(cs(alertEl).color),
            paddingTop: cs(alertEl).paddingTop,
            paddingLeft: cs(alertEl).paddingLeft,
          },
          approve: {
            disabled: approve.disabled,
            accessibilityLabel: approve.getAttribute('aria-label'),
            backgroundColor: toHex(cs(approve).backgroundColor),
            color: toHex(cs(approve).color),
            paddingTop: cs(approve).paddingTop,
            paddingLeft: cs(approve).paddingLeft,
            borderRadius: cs(approve).borderTopLeftRadius,
          },
          rollback: {
            disabled: rollback.disabled,
            backgroundColor: toHex(cs(rollback).backgroundColor),
            color: toHex(cs(rollback).color),
            paddingTop: cs(rollback).paddingTop,
            paddingLeft: cs(rollback).paddingLeft,
            borderRadius: cs(rollback).borderTopLeftRadius,
          },
          heading: {
            color: toHex(cs(heading).color),
            fontSize: cs(heading).fontSize,
            fontWeight: cs(heading).fontWeight,
          },
          summary: {
            color: toHex(cs(summary).color),
            fontSize: cs(summary).fontSize,
            fontWeight: cs(summary).fontWeight,
          },
          checkItem: {
            color: toHex(cs(checkItem).color),
            fontSize: cs(checkItem).fontSize,
            fontWeight: cs(checkItem).fontWeight,
          },
        }
      })

    const normalizeWeb = (w) => ({
      card: {
        backgroundColor: w.card.backgroundColor,
        borderColor: w.card.borderColor,
        paddingTop: pxNumber(w.card.paddingTop),
        borderRadius: pxNumber(w.card.borderRadius),
      },
      rootStack: {
        flexDirection: w.rootStack.flexDirection,
        gap: pxNumber(w.rootStack.gap),
      },
      actionsRow: {
        flexDirection: w.actionsRow.flexDirection,
        gap: pxNumber(w.actionsRow.gap),
      },
      alert: {
        backgroundColor: w.alert.backgroundColor,
        borderColor: w.alert.borderColor,
        color: w.alert.color,
        paddingTop: pxNumber(w.alert.paddingTop),
        paddingLeft: pxNumber(w.alert.paddingLeft),
      },
      approve: {
        disabled: w.approve.disabled,
        accessibilityLabel: w.approve.accessibilityLabel,
        backgroundColor: w.approve.backgroundColor,
        color: w.approve.color,
        paddingTop: pxNumber(w.approve.paddingTop),
        paddingLeft: pxNumber(w.approve.paddingLeft),
        borderRadius: pxNumber(w.approve.borderRadius),
      },
      rollback: {
        disabled: w.rollback.disabled,
        backgroundColor: w.rollback.backgroundColor,
        color: w.rollback.color,
        paddingTop: pxNumber(w.rollback.paddingTop),
        paddingLeft: pxNumber(w.rollback.paddingLeft),
        borderRadius: pxNumber(w.rollback.borderRadius),
      },
      heading: {
        color: w.heading.color,
        fontSize: pxNumber(w.heading.fontSize),
        fontWeight: String(w.heading.fontWeight),
      },
      summary: {
        color: w.summary.color,
        fontSize: pxNumber(w.summary.fontSize),
        fontWeight: String(w.summary.fontWeight),
      },
      checkItem: {
        color: w.checkItem.color,
        fontSize: pxNumber(w.checkItem.fontSize),
        fontWeight: String(w.checkItem.fontWeight),
      },
    })

    const stripNativeOnly = (n) => {
      const { liveRegion: _live, ...alertRest } = n.alert
      return {
        card: n.card,
        rootStack: n.rootStack,
        actionsRow: n.actionsRow,
        alert: alertRest,
        approve: n.approve,
        rollback: n.rollback,
        heading: n.heading,
        summary: n.summary,
        checkItem: n.checkItem,
      }
    }

    const webLocked = normalizeWeb(await readWeb())
    assert.deepEqual(webLocked, stripNativeOnly(nativeLocked), 'locked state Web vs Native parity')

    await page.evaluate(() => window.__a2uiSpike.applyUnblock())
    // Wait for `transition-colors` (150ms) on the Approve button to settle on Web.
    const expectedAccentHex = nativeHarness.tokenHex('hozo-accent')
    await page.waitForFunction((accentHex) => {
      const approve = document.querySelectorAll('#root button')[0]
      if (!approve || approve.disabled) return false
      const canvas = document.createElement('canvas')
      canvas.width = 1
      canvas.height = 1
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = getComputedStyle(approve).backgroundColor
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
      const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
      return hex === accentHex
    }, expectedAccentHex)

    const webUnlocked = normalizeWeb(await readWeb())
    assert.deepEqual(
      webUnlocked,
      stripNativeOnly(nativeUnlocked),
      'live in-place unlocked state Web vs Native parity',
    )

    await page.getByRole('button', { name: 'Approve release 0.5.2 for production' }).click()
    await page.getByRole('button', { name: 'Rollback' }).click()
    const webActions = await page.evaluate(() => window.__a2uiSpike.getActions())
    assert.deepEqual(webActions, nativeActions, 'Web vs Native dispatched A2UI action parity')
  } finally {
    await page.close()
  }
})

test('A form collects the same input on Web and Native, and shows the agent its rejection', {
  skip: !executablePath,
}, async (t) => {
  const actions = []
  const store = createA2uiStore({
    catalogs: [nativeHarness.hozoUiCatalog],
    onAction: (action) => actions.push(action),
    now: () => '2026-11-25T00:00:00.000Z',
  })
  assert.deepEqual(store.processMessages(rollbackFormMessages), [])
  const [literal] = store.processMessage({
    version: '1.0',
    updateComponents: {
      surfaceId: SURFACE_ID,
      components: [{ id: 'reason', component: 'TextField', label: 'Reason', value: 'fixed' }],
    },
  })
  assert.equal(literal.error.code, 'VALIDATION_FAILED', 'an unbound input could never change')
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(() => act(() => tree.unmount()))
  const input = () => tree.root.findByType('NativeTextInput')
  const boxes = () =>
    tree.root
      .findAllByType('NativePressable')
      .filter((n) => n.props.accessibilityRole === 'checkbox')
  const submit = () =>
    tree.root.findAllByType('NativePressable').find((n) => n.props.accessibilityRole === 'button')

  assert.equal(input().props.accessibilityLabel, 'Reason')
  assert.deepEqual(
    boxes().map((n) => n.props.accessibilityState.checked),
    [false, true],
  )
  await act(() => input().props.onChangeText('Error rate'))
  await act(() => boxes()[0].props.onPress())
  assert.equal(input().props.value, 'Error rate')
  assert.deepEqual(
    boxes().map((n) => n.props.accessibilityState.checked),
    [true, true],
  )
  const radios = () =>
    tree.root.findAllByType('NativePressable').filter((n) => n.props.accessibilityRole === 'radio')
  await act(() => radios()[1].props.onPress())
  assert.deepEqual(
    radios().map((n) => n.props.accessibilityState.checked),
    [false, true],
  )
  await act(() => submit().props.onPress())
  await act(() => store.processMessage(rollbackFormRejection))
  assert.match(input().props.accessibilityHint, /Say which incident this is for/)
  assert.equal(input().props.value, 'Error rate')

  const page = await browser.newPage()
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    assert.deepEqual(await page.evaluate(() => window.__a2uiSpike.loadVersion('form')), [])
    const reason = page.getByRole('textbox', { name: 'Reason' })
    await reason.pressSequentially('Eror rate')
    // Typing in the middle: a value written back late would throw the caret to the end.
    await reason.press('Home')
    await reason.press('ArrowRight')
    await reason.press('ArrowRight')
    await reason.pressSequentially('r')
    assert.equal(await reason.inputValue(), 'Error rate')
    await page.getByRole('checkbox', { name: 'Web' }).click()
    await page.getByRole('radio', { name: 'Tonight' }).click()
    await page.getByRole('button', { name: 'Request rollback' }).click()
    assert.deepEqual(await page.evaluate(() => window.__a2uiSpike.getActions()), actions)
  } finally {
    await page.close()
  }
  assert.deepEqual(actions[0].action.context, {
    reason: 'Error rate',
    targets: [
      { name: 'Web', selected: true },
      { name: 'Android', selected: true },
    ],
    when: 'tonight',
  })
})

test('An agent can replace the components on a mounted Native screen', async (t) => {
  // The form's components call hooks the first screen's do not.
  const store = createA2uiStore({ catalogs: [nativeHarness.hozoUiCatalog] })
  store.processMessages(deploymentStatusV1Messages)
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(() => act(() => tree.unmount()))
  await act(() => {
    store.processMessage({ version: '1.0', deleteSurface: { surfaceId: SURFACE_ID } })
    store.processMessages(rollbackFormMessages)
  })
  assert.equal(tree.root.findAllByType('NativeTextInput').length, 1)
})

test('A hidden component stays on screen and leaves the accessibility tree', {
  skip: !executablePath,
}, async (t) => {
  const hide = {
    version: '1.0',
    updateComponents: {
      surfaceId: SURFACE_ID,
      components: [
        {
          id: 'rollback_btn',
          component: 'Button',
          label: 'Undo',
          '@accessibility': { hidden: true },
        },
      ],
    },
  }
  const store = createA2uiStore({ catalogs: [nativeHarness.hozoUiCatalog] })
  assert.deepEqual(store.processMessages([...deploymentStatusV1Messages, hide]), [])
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(() => act(() => tree.unmount()))
  const hidden = tree.root.findAllByType('NativeView').filter((n) => n.props['aria-hidden'])
  assert.equal(hidden.length, 1)
  assert.equal(hidden[0].findAllByType('NativePressable').length, 1)

  const page = await browser.newPage()
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    assert.deepEqual(await page.evaluate((message) => window.__a2uiSpike.send([message]), hide), [])
    await page.getByText('Undo').waitFor()
    assert.equal(await page.getByRole('button', { name: 'Undo' }).count(), 0)
  } finally {
    await page.close()
  }
})

test('Text reads numeric fields from repeated rows on Web and Native', async (t) => {
  const store = createA2uiStore({ catalogs: [nativeHarness.hozoUiCatalog] })
  const initial = {
    version: '1.0',
    createSurface: {
      surfaceId: SURFACE_ID,
      catalogId: nativeHarness.hozoUiCatalog.id,
      components: [
        { id: 'root', component: 'Stack', children: { componentId: 'row', path: '/rows' } },
        { id: 'row', component: 'Stack', direction: 'row', children: ['name', 'count'] },
        { id: 'name', component: 'Text', text: { '@path': 'name' } },
        { id: 'count', component: 'Text', text: { '@path': 'count' } },
      ],
      dataModel: {
        rows: [
          { name: 'Q1', count: 0 },
          { name: 'Q2', count: 120 },
        ],
      },
    },
  }
  const changed = {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/rows',
      value: [
        { name: 'Delta', count: -2.5 },
        { name: 'Missing', count: { orders: 2 } },
      ],
    },
  }
  const page = await browser?.newPage()
  if (page) {
    t.after(() => page.close())
    await page.goto(baseUrl)
    await page.waitForFunction(() => Boolean(window.__a2uiSpike))
  }
  const textOf = (node) =>
    node.children.map((child) => (typeof child === 'string' ? child : textOf(child))).join('')
  let tree
  t.after(() => act(() => tree?.unmount()))
  for (const [message, lastLabel, expected] of [
    [initial, 'Q2', ['Q1', '0', 'Q2', '120']],
    [changed, 'Missing', ['Delta', '-2.5', 'Missing']],
  ]) {
    await act(() => {
      assert.deepEqual(store.processMessage(message), [])
      tree ??= create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
    })
    const native = textOf(tree.root)
    assert.equal(native, expected.join(''))
    if (page) {
      assert.deepEqual(
        await page.evaluate((msg) => {
          const api = window.__a2uiSpike
          return msg.createSurface ? api.load([msg]) : api.send([msg])
        }, message),
        [],
      )
      await page.getByText(lastLabel, { exact: true }).waitFor()
      assert.equal(await page.locator('#root').textContent(), native)
    }
  }
})

test("An agent's Markdown in a Text draws the same on Web and Native", {
  skip: !executablePath,
}, async (t) => {
  // A2UI's Text carries simple Markdown (#2566). The summary is `body` and
  // `subtle`: its tone and size have to reach the paragraph and the list on
  // Native too, where a View passes no text style down.
  const markdown = {
    version: '1.0',
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: '/release/summary',
      value: '**Blocked** by `lint`,\nfor now:\n\n- one check\n- two checks',
    },
  }
  const NNBSP = String.fromCodePoint(0x202f)
  const hex = (color) => color?.toLowerCase()
  const weight = (w) => (w === 'bold' ? '700' : w === 'normal' ? '400' : String(w))

  const store = createA2uiStore({ catalogs: [nativeHarness.hozoUiCatalog] })
  assert.deepEqual(store.processMessages([...deploymentStatusV1Messages, markdown]), [])
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(() => act(() => tree.unmount()))
  const textOf = (node) =>
    (node.children ?? [])
      .map((child) => (typeof child === 'string' ? child : textOf(child)))
      .join('')
  const texts = tree.root.findAllByType('NativeText')
  const find = (text) => texts.find((node) => textOf(node) === text)
  const paragraph = find(`Blocked by ${NNBSP}lint${NNBSP}, for now:`)
  const item = find('one check')
  const native = {
    paragraph: {
      color: hex(flat(paragraph.props.style).color),
      fontSize: flat(paragraph.props.style).fontSize,
    },
    strong: weight(flat(find('Blocked').props.style).fontWeight),
    codeBackground: hex(flat(find(`${NNBSP}lint${NNBSP}`).props.style).backgroundColor),
    items: texts.filter((node) => textOf(node) === '•').length,
    item: {
      color: hex(flat(item.props.style).color),
      fontSize: flat(item.props.style).fontSize,
    },
  }

  const page = await browser.newPage()
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    assert.deepEqual(
      await page.evaluate((message) => window.__a2uiSpike.send([message]), markdown),
      [],
    )
    await page.getByText('one check').waitFor()
    const web = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      const toHex = (cssColor) => {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = cssColor
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
      }
      const ps = Array.from(document.querySelectorAll('#root p'))
      const paragraph = ps.find((p) => p.textContent.startsWith('Blocked'))
      const item = ps.find((p) => p.textContent === 'one check')
      const cs = (el) => getComputedStyle(el)
      return {
        text: paragraph.textContent,
        paragraph: {
          color: toHex(cs(paragraph).color),
          fontSize: Number.parseFloat(cs(paragraph).fontSize),
        },
        strong: cs(paragraph.querySelector('strong')).fontWeight,
        codeBackground: toHex(cs(paragraph.querySelector('code')).backgroundColor),
        items: Array.from(document.querySelectorAll('#root li [aria-hidden="true"]')).filter(
          (el) => el.textContent === '•',
        ).length,
        item: { color: toHex(cs(item).color), fontSize: Number.parseFloat(cs(item).fontSize) },
      }
    })
    // The soft line break is a space on both platforms.
    assert.equal(web.text, `Blocked by ${NNBSP}lint${NNBSP}, for now:`)
    delete web.text
    assert.deepEqual(native, web)
    assert.equal(web.items, 2)
    assert.equal(web.paragraph.fontSize, 14)

    // A streamed edit can change both the number and nesting of inline
    // tokens without remounting the paragraph that owns them.
    for (const [value, visible] of [
      ['Ready', 'Ready'],
      ['Ready for **review**', 'review'],
      ['', null],
      ['*Done*', 'Done'],
    ]) {
      const change = { ...markdown, updateDataModel: { ...markdown.updateDataModel, value } }
      await act(() => {
        assert.deepEqual(store.processMessage(change), [])
      })
      const labels = tree.root.findAllByType('NativeText').map(textOf)
      if (visible) assert.ok(labels.includes(visible), `Native text: ${visible}`)
      else assert.ok(!labels.includes('review'))
    }
  } finally {
    await page.close()
  }
})

test('Switch, Badge, Separator, Tabs, RadioGroup error/description, and client-side checks have Web and Native parity', {
  skip: !executablePath,
}, async (t) => {
  const messages = [
    {
      version: '1.0',
      createSurface: {
        surfaceId: SURFACE_ID,
        catalogId: 'urn:hozo:a2ui:ui:v1',
        sendDataModel: true,
        components: [
          {
            id: 'root',
            component: 'Stack',
            children: ['header_row', 'divider', 'tabs'],
          },
          {
            id: 'header_row',
            component: 'Stack',
            direction: 'row',
            gap: 'tight',
            align: 'center',
            children: ['status_badge', 'count_badge'],
          },
          {
            id: 'status_badge',
            component: 'Badge',
            text: 'Canary',
            tone: 'accent',
          },
          {
            id: 'count_badge',
            component: 'Badge',
            count: 120,
            max: 99,
            tone: 'danger',
            '@accessibility': { label: '120 warnings' },
          },
          {
            id: 'divider',
            component: 'Separator',
            orientation: 'horizontal',
          },
          {
            id: 'tabs',
            component: 'Tabs',
            '@accessibility': { label: 'Release sections' },
            tabs: [
              { label: 'Controls', child: 'controls_panel' },
              { label: 'Notes', child: 'notes_panel' },
            ],
          },
          {
            id: 'controls_panel',
            component: 'Stack',
            gap: 'normal',
            children: ['owner_email', 'canary_switch', 'region_group', 'send_btn'],
          },
          {
            id: 'owner_email',
            component: 'TextField',
            label: 'Owner email',
            value: { '@path': '/form/email' },
            checks: [
              {
                condition: { '@call': 'email', args: { value: { '@path': '/form/email' } } },
                message: 'Provide a valid email.',
              },
            ],
          },
          {
            id: 'canary_switch',
            component: 'Switch',
            label: 'Enable canary',
            value: { '@path': '/form/canary' },
          },
          {
            id: 'region_group',
            component: 'RadioGroup',
            label: 'Region',
            description: 'Target deployment cluster.',
            value: { '@path': '/form/region' },
            options: [
              { label: 'US East', value: 'us-east' },
              { label: 'Tokyo', value: 'ap-northeast' },
            ],
            checks: [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/form/region' } } },
                message: 'Pick a target region.',
              },
            ],
          },
          {
            id: 'send_btn',
            component: 'Button',
            label: 'Save settings',
            action: {
              event: {
                name: 'save_settings',
                context: {
                  email: { '@path': '/form/email' },
                  canary: { '@path': '/form/canary' },
                  region: { '@path': '/form/region' },
                },
              },
            },
          },
          {
            id: 'notes_panel',
            component: 'Text',
            text: {
              '@call': 'formatString',
              args: { template: 'Owner: {email}', values: { email: { '@path': '/form/email' } } },
            },
          },
        ],
        dataModel: {
          form: { email: 'invalid', canary: false, region: '' },
        },
      },
    },
  ]

  // 1. Native run
  const nativeActions = []
  const store = createA2uiStore({
    catalogs: [nativeHarness.hozoUiCatalog],
    onAction: (action) => nativeActions.push(action),
    now: () => '2026-11-25T00:00:00.000Z',
  })
  assert.deepEqual(store.processMessages(messages), [])
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(() => act(() => tree.unmount()))

  const textOf = (node) =>
    (node.children ?? [])
      .map((child) => (typeof child === 'string' ? child : textOf(child)))
      .join('')
  const nativeTexts = () => tree.root.findAllByType('NativeText').map(textOf)
  assert.ok(nativeTexts().includes('Canary'))
  assert.ok(nativeTexts().includes('99+'))
  assert.ok(nativeTexts().includes('Provide a valid email.'))
  assert.ok(nativeTexts().includes('Target deployment cluster.'))
  assert.ok(nativeTexts().includes('Pick a target region.'))
  assert.ok(
    tree.root.findAllByType('NativeView').some((node) => node.props.role === 'separator'),
    'Native Separator carries role="separator"',
  )

  const nativeInput = () => tree.root.findByType('NativeTextInput')
  const nativeSwitch = () =>
    tree.root.findAllByType('NativePressable').find((n) => n.props.accessibilityRole === 'switch')
  const nativeRadios = () =>
    tree.root.findAllByType('NativePressable').filter((n) => n.props.accessibilityRole === 'radio')
  const nativeTabs = () =>
    tree.root.findAllByType('NativePressable').filter((n) => n.props.accessibilityRole === 'tab')
  const nativeSave = () =>
    tree.root.findAllByType('NativePressable').find((n) => n.props.accessibilityRole === 'button')

  await act(() => nativeInput().props.onChangeText('alice@hozo.dev'))
  await act(() => nativeSwitch().props.onPress())
  await act(() => nativeRadios()[1].props.onPress())
  assert.equal(nativeTexts().includes('Provide a valid email.'), false)
  assert.equal(nativeTexts().includes('Pick a target region.'), false)
  await act(() => nativeSave().props.onPress())
  await act(() => nativeTabs()[1].props.onPress())
  assert.ok(nativeTexts().includes('Owner: alice@hozo.dev'))

  // 2. Web Chromium run on the exact same A2UI messages
  const page = await browser.newPage()
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    assert.deepEqual(
      await page.evaluate((payload) => window.__a2uiSpike.load(payload), messages),
      [],
    )
    await page.getByText('Canary', { exact: true }).waitFor()
    await page.getByText('99+').waitFor()
    assert.equal(await page.getByRole('separator').count(), 1)
    await page.getByText('Provide a valid email.').waitFor()
    await page.getByText('Target deployment cluster.').waitFor()
    await page.getByText('Pick a target region.').waitFor()

    await page.getByRole('textbox', { name: 'Owner email' }).fill('alice@hozo.dev')
    await page.getByRole('switch', { name: 'Enable canary' }).click()
    await page.getByRole('radio', { name: 'Tokyo' }).click()
    assert.equal(await page.getByText('Provide a valid email.').count(), 0)
    assert.equal(await page.getByText('Pick a target region.').count(), 0)
    await page.getByRole('button', { name: 'Save settings' }).click()
    await page.getByRole('tab', { name: 'Notes' }).click()
    await page.getByText('Owner: alice@hozo.dev').waitFor()

    const webActions = await page.evaluate(() => window.__a2uiSpike.getActions())
    assert.deepEqual(webActions, nativeActions)
    assert.deepEqual(webActions[0].dataModel, {
      form: { email: 'alice@hozo.dev', canary: true, region: 'ap-northeast' },
    })
  } finally {
    await page.close()
  }
})

test('TextArea, Select, MultiSelect, and Slider have Web and Native parity', {
  skip: !executablePath,
}, async (t) => {
  const messages = [
    {
      version: '1.0',
      createSurface: {
        surfaceId: SURFACE_ID,
        catalogId: 'urn:hozo:a2ui:ui:v1',
        sendDataModel: true,
        components: [
          {
            id: 'root',
            component: 'Stack',
            gap: 'normal',
            children: ['summary_area', 'env_select', 'channels_multi', 'rollout_slider', 'submit'],
          },
          {
            id: 'summary_area',
            component: 'TextArea',
            label: 'Incident summary',
            description: 'Describe impact and mitigation.',
            placeholder: 'Write details...',
            minRows: 3,
            maxRows: 6,
            value: { '@path': '/incident/summary' },
            checks: [
              {
                condition: {
                  '@call': 'length',
                  args: { value: { '@path': '/incident/summary' }, min: 5 },
                },
                message: 'Summary needs at least 5 characters.',
              },
            ],
          },
          {
            id: 'env_select',
            component: 'Select',
            label: 'Target environment',
            placeholder: 'Choose environment',
            value: { '@path': '/incident/env' },
            options: [
              { label: 'Staging', value: 'staging' },
              { label: 'Production', value: 'production' },
            ],
            checks: [
              {
                condition: { '@call': 'required', args: { value: { '@path': '/incident/env' } } },
                message: 'Pick an environment.',
              },
            ],
          },
          {
            id: 'channels_multi',
            component: 'MultiSelect',
            label: 'Notify channels',
            description: 'Select all teams to notify.',
            value: { '@path': '/incident/channels' },
            options: [
              { label: 'Slack', value: 'slack' },
              { label: 'PagerDuty', value: 'pagerduty' },
              { label: 'Statuspage', value: 'statuspage' },
            ],
            checks: [
              {
                condition: {
                  '@call': 'length',
                  args: { value: { '@path': '/incident/channels' }, min: 1 },
                },
                message: 'Select at least one channel.',
              },
            ],
          },
          {
            id: 'rollout_slider',
            component: 'Slider',
            label: 'Canary traffic',
            description: 'Percentage of traffic routed to canary.',
            value: { '@path': '/incident/canary' },
            min: 0,
            max: 100,
            step: 5,
            checks: [
              {
                condition: {
                  '@call': 'numeric',
                  args: { value: { '@path': '/incident/canary' }, min: 10, max: 50 },
                },
                message: 'Keep canary between 10 and 50.',
              },
            ],
          },
          {
            id: 'submit',
            component: 'Button',
            label: 'Launch incident update',
            tone: 'accent',
            action: {
              event: {
                name: 'submit_incident',
                context: {
                  summary: { '@path': '/incident/summary' },
                  env: { '@path': '/incident/env' },
                  channels: { '@path': '/incident/channels' },
                  canary: { '@path': '/incident/canary' },
                },
              },
            },
          },
        ],
        dataModel: {
          incident: { summary: 'bad', env: '', channels: [], canary: 5 },
        },
      },
    },
  ]

  // 1. Native run
  const nativeActions = []
  const store = createA2uiStore({
    catalogs: [nativeHarness.hozoUiCatalog],
    onAction: (action) => nativeActions.push(action),
    now: () => '2026-11-25T00:00:00.000Z',
  })
  assert.deepEqual(store.processMessages(messages), [])
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(() => act(() => tree.unmount()))

  const textOf = (node) =>
    (node.children ?? [])
      .map((child) => (typeof child === 'string' ? child : textOf(child)))
      .join('')
  const nativeTexts = () => tree.root.findAllByType('NativeText').map(textOf)

  assert.ok(nativeTexts().includes('Summary needs at least 5 characters.'))
  assert.ok(nativeTexts().includes('Pick an environment.'))
  assert.ok(nativeTexts().includes('Select at least one channel.'))
  assert.ok(nativeTexts().includes('Keep canary between 10 and 50.'))
  assert.ok(nativeTexts().includes('5'))

  // Edit TextArea
  const nativeTextArea = tree.root.findByType('NativeTextInput')
  await act(() => nativeTextArea.props.onChangeText('Mitigated 5xx spike in API gateway'))

  // Open NativeSelect fallback sheet and choose Production
  const nativeSelectTrigger = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityRole === 'combobox')
  assert.ok(nativeSelectTrigger, 'NativeSelect renders combobox trigger')
  await act(() => nativeSelectTrigger.props.onPress())
  const productionOption = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityRole === 'menuitem' && textOf(n) === 'Production')
  assert.ok(productionOption, 'NativeSelect modal exposes Production option')
  await act(() => productionOption.props.onPress())

  // Toggle two options in MultiSelect (Listbox)
  const listOption = (name) =>
    tree.root
      .findAllByType('NativePressable')
      .find((n) => n.props.accessibilityRole === 'menuitem' && textOf(n) === name)
  await act(() => listOption('Slack').props.onPress())
  await act(() => listOption('PagerDuty').props.onPress())

  // Increment Slider twice via accessibilityAction (5 -> 10 -> 15)
  const nativeSliderThumb = tree.root
    .findAllByType('NativeView')
    .find((n) => n.props.accessibilityRole === 'adjustable')
  assert.ok(nativeSliderThumb, 'Native Slider thumb carries accessibilityRole="adjustable"')
  await act(() =>
    nativeSliderThumb.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }),
  )
  await act(() =>
    nativeSliderThumb.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }),
  )

  assert.ok(nativeTexts().includes('15'))
  assert.equal(nativeTexts().includes('Summary needs at least 5 characters.'), false)
  assert.equal(nativeTexts().includes('Pick an environment.'), false)
  assert.equal(nativeTexts().includes('Select at least one channel.'), false)
  assert.equal(nativeTexts().includes('Keep canary between 10 and 50.'), false)

  const nativeSubmit = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityRole === 'button' && textOf(n) === 'Launch incident update')
  await act(() => nativeSubmit.props.onPress())

  // 2. Web Chromium run on the exact same A2UI messages
  const page = await browser.newPage()
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    assert.deepEqual(
      await page.evaluate((payload) => window.__a2uiSpike.load(payload), messages),
      [],
    )
    await page.getByText('Summary needs at least 5 characters.').waitFor()
    await page.getByText('Pick an environment.').waitFor()
    await page.getByText('Select at least one channel.').waitFor()
    await page.getByText('Keep canary between 10 and 50.').waitFor()

    await page
      .getByRole('textbox', { name: 'Incident summary' })
      .fill('Mitigated 5xx spike in API gateway')
    await page.getByRole('combobox', { name: 'Target environment' }).selectOption('production')
    await page.getByRole('option', { name: 'Slack' }).click()
    await page.getByRole('option', { name: 'PagerDuty' }).click()

    const webSlider = page.getByRole('slider', { name: 'Canary traffic' })
    await webSlider.focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')

    await page.getByText('15', { exact: true }).waitFor()
    assert.equal(await page.getByText('Summary needs at least 5 characters.').count(), 0)
    assert.equal(await page.getByText('Pick an environment.').count(), 0)
    assert.equal(await page.getByText('Select at least one channel.').count(), 0)
    assert.equal(await page.getByText('Keep canary between 10 and 50.').count(), 0)

    await page.getByRole('button', { name: 'Launch incident update' }).click()

    const webActions = await page.evaluate(() => window.__a2uiSpike.getActions())
    assert.deepEqual(webActions, nativeActions)
    assert.deepEqual(webActions[0].dataModel, {
      incident: {
        summary: 'Mitigated 5xx spike in API gateway',
        env: 'production',
        channels: ['slack', 'pagerduty'],
        canary: 15,
      },
    })
  } finally {
    await page.close()
  }
})

test('DateTimeInput, Accordion, and Modal have Web and Native parity', {
  skip: !executablePath,
}, async (t) => {
  const messages = [
    {
      version: '1.0',
      createSurface: {
        surfaceId: SURFACE_ID,
        catalogId: 'urn:hozo:a2ui:ui:v1',
        sendDataModel: true,
        components: [
          {
            id: 'root',
            component: 'Stack',
            gap: 'normal',
            children: ['release_date', 'release_time', 'audit_acc', 'confirm_modal'],
          },
          {
            id: 'release_date',
            component: 'DateTimeInput',
            label: 'Release date',
            mode: 'date',
            value: { '@path': '/schedule/date' },
            min: '2026-12-01',
            max: '2026-12-31',
            checks: [
              {
                condition: {
                  '@call': 'regex',
                  args: { value: { '@path': '/schedule/date' }, pattern: '^2026-12-1[5-9]$' },
                },
                message: 'Choose December 15 or later.',
              },
            ],
          },
          {
            id: 'release_time',
            component: 'DateTimeInput',
            label: 'Window time',
            mode: 'time',
            value: { '@path': '/schedule/time' },
          },
          {
            id: 'audit_acc',
            component: 'Accordion',
            items: [
              { id: 'audit', title: 'Audit details', child: 'audit_body' },
              { id: 'rollback', title: 'Rollback notes', child: 'rollback_body' },
            ],
          },
          {
            id: 'audit_body',
            component: 'Text',
            text: 'Signed by release CI.',
          },
          {
            id: 'rollback_body',
            component: 'Text',
            text: 'Automatic rollback in 5m.',
          },
          {
            id: 'confirm_modal',
            component: 'Modal',
            title: 'Confirm schedule',
            triggerLabel: 'Review schedule',
            triggerTone: 'accent',
            closeLabel: 'Dismiss',
            open: { '@path': '/modalOpen' },
            content: 'modal_body',
          },
          {
            id: 'modal_body',
            component: 'Stack',
            gap: 'tight',
            children: ['modal_summary', 'confirm_btn'],
          },
          {
            id: 'modal_summary',
            component: 'Text',
            text: {
              '@call': 'formatString',
              args: {
                template: 'Scheduled {date} at {time}',
                values: {
                  date: { '@path': '/schedule/date' },
                  time: { '@path': '/schedule/time' },
                },
              },
            },
          },
          {
            id: 'confirm_btn',
            component: 'Button',
            label: 'Confirm schedule',
            tone: 'accent',
            action: {
              event: {
                name: 'confirm_schedule',
                context: {
                  date: { '@path': '/schedule/date' },
                  time: { '@path': '/schedule/time' },
                },
              },
            },
          },
        ],
        dataModel: {
          schedule: { date: '2026-12-10', time: '09:30' },
          modalOpen: false,
        },
      },
    },
  ]

  // 1. Native run
  const nativeActions = []
  const store = createA2uiStore({
    catalogs: [nativeHarness.hozoUiCatalog],
    onAction: (action) => nativeActions.push(action),
    now: () => '2026-11-25T00:00:00.000Z',
  })
  assert.deepEqual(store.processMessages(messages), [])
  let tree
  await act(() => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  t.after(() => act(() => tree.unmount()))

  const textOf = (node) =>
    (node.children ?? [])
      .map((child) => (typeof child === 'string' ? child : textOf(child)))
      .join('')
  const nativeTexts = () => tree.root.findAllByType('NativeText').map(textOf)

  assert.ok(nativeTexts().includes('Choose December 15 or later.'))
  assert.equal(nativeTexts().includes('Signed by release CI.'), false)

  // Pick December 15 on Native DatePicker
  const dateTrigger = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityLabel === 'Release date')
  assert.ok(dateTrigger, 'Native DatePicker renders trigger')
  await act(() => dateTrigger.props.onPress())
  const day15 = tree.root.findAllByType('NativePressable').find((n) => textOf(n) === '15')
  assert.ok(day15, 'Native calendar renders day 15')
  await act(() => day15.props.onPress())
  assert.equal(store.getSurface(SURFACE_ID)?.dataModel.schedule.date, '2026-12-15')
  assert.equal(nativeTexts().includes('Choose December 15 or later.'), false)

  // Increment hour on Native TimePicker (09:30 -> 10:30)
  const incHour = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityLabel === 'Increase Hour')
  assert.ok(incHour, 'Native TimePicker renders Increase Hour stepper')
  await act(() => incHour.props.onPress())
  assert.equal(store.getSurface(SURFACE_ID)?.dataModel.schedule.time, '10:30')

  // Expand Accordion section on Native
  const accTrigger = tree.root
    .findAllByType('NativePressable')
    .find((n) => textOf(n) === 'Audit details')
  assert.ok(accTrigger, 'Native Accordion renders Audit details trigger')
  await act(() => accTrigger.props.onPress())
  assert.ok(nativeTexts().includes('Signed by release CI.'))

  // Open Modal on Native via trigger, confirm action inside, then dismiss
  const modalTrigger = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityRole === 'button' && textOf(n) === 'Review schedule')
  assert.ok(modalTrigger, 'Native Modal renders trigger button')
  await act(() => modalTrigger.props.onPress())
  assert.equal(store.getSurface(SURFACE_ID)?.dataModel.modalOpen, true)
  assert.ok(nativeTexts().includes('Scheduled 2026-12-15 at 10:30'))

  const confirmBtn = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityRole === 'button' && textOf(n) === 'Confirm schedule')
  assert.ok(confirmBtn, 'Native Modal renders inner confirm button')
  await act(() => confirmBtn.props.onPress())

  const dismissBtn = tree.root
    .findAllByType('NativePressable')
    .find((n) => n.props.accessibilityRole === 'button' && textOf(n) === 'Dismiss')
  await act(() => dismissBtn.props.onPress())
  assert.equal(store.getSurface(SURFACE_ID)?.dataModel.modalOpen, false)

  // 2. Web Chromium run on the exact same A2UI messages
  const page = await browser.newPage()
  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    assert.deepEqual(
      await page.evaluate((payload) => window.__a2uiSpike.load(payload), messages),
      [],
    )
    await page.getByText('Choose December 15 or later.').waitFor()

    // Pick December 15 on Web DatePicker (locale-agnostic cell match)
    await page.getByRole('button', { name: 'Release date' }).click()
    await page.getByRole('gridcell').filter({ hasText: /^15$/ }).first().click()
    assert.equal(await page.getByText('Choose December 15 or later.').count(), 0)

    // Increment hour on Web TimePicker (09:30 -> 10:30)
    const hourSpin = page.getByRole('spinbutton', { name: 'Hour' })
    await hourSpin.focus()
    await page.keyboard.press('ArrowUp')

    // Expand Accordion section on Web
    await page.getByRole('button', { name: 'Audit details' }).click()
    await page.getByText('Signed by release CI.').waitFor()

    // Open Modal on Web, verify content, dispatch action, dismiss
    await page.getByRole('button', { name: 'Review schedule' }).click()
    const dialog = page.getByRole('dialog', { name: 'Confirm schedule' })
    await dialog.waitFor()
    await dialog.getByText('Scheduled 2026-12-15 at 10:30').waitFor()
    await dialog.getByRole('button', { name: 'Confirm schedule' }).click()
    await dialog.getByRole('button', { name: 'Dismiss' }).click()
    await dialog.waitFor({ state: 'hidden' })

    const webActions = await page.evaluate(() => window.__a2uiSpike.getActions())
    assert.deepEqual(webActions, nativeActions)
    assert.deepEqual(webActions[0].dataModel, {
      schedule: { date: '2026-12-15', time: '10:30' },
      modalOpen: true,
    })
  } finally {
    await page.close()
  }
})
