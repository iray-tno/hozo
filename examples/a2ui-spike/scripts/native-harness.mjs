// The A2UI catalogs compiled for React Native by Hozo's own compiler, with the
// platform's components as strings, so a test can read the styles each gets.
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCompiler, openCandidateCache } from '@hozo/compiler'
import { loadTheme } from '@hozo/tailwind'
import { build, transformSync } from 'esbuild'
import React from 'react'
import * as classResolverRuntime from '../../../packages/engine/src/generated/class-resolver.ts'
import * as shadowRuntime from '../../../packages/engine/src/generated/shadow-slots.ts'
import * as transformRuntime from '../../../packages/engine/src/generated/transform-slots.ts'
import { transformHozoSource } from '../../../packages/metro/src/transform.ts'

const require = createRequire(import.meta.url)
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const uiRoot = path.join(repoRoot, 'packages', 'ui')
const filename = (relative) => path.join(repoRoot, relative).replaceAll('\\', '/')

export const flat = (value) => Object.assign({}, ...[value].flat(Infinity).filter(Boolean))

// Compile the exact same `hozo-catalog.tsx` + `@hozo/ui` sources for Native
// using Hozo's real Native compiler and real `@hozo/ui/src/theme.css`.
export async function buildNativeCatalogHarness() {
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
    'packages/ui/src/date-range-picker.tsx',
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
    'packages/ui/src/markdown.tsx',
    'packages/a2ui/src/hozo-catalog.tsx',
    'packages/a2ui/src/basic-context.tsx',
    'packages/a2ui/src/basic-layout.tsx',
    'packages/a2ui/src/basic-inputs.tsx',
    'packages/a2ui/src/basic-images.tsx',
    'packages/a2ui/src/basic-media.tsx',
    'packages/ui/src/chip.tsx',
    'packages/ui/src/cross.tsx',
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
  const opened = []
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
        export { createA2uiBasicCatalogs, a2uiBasicCatalogs } from ${JSON.stringify(filename('packages/a2ui/src/basic-catalog.tsx'))}
        export { a2uiBasicMedia } from ${JSON.stringify(filename('packages/a2ui/src/basic-media.tsx'))}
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
          builder.onResolve({ filter: /^#open-url$/ }, () => ({
            path: filename('packages/a2ui/src/open-url.native.ts'),
          }))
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
              `export { HozoDateRangePicker as DateRangePicker } from ${JSON.stringify(filename('packages/ui/src/date-range-picker.tsx'))};`,
              `export { HozoDateTimePicker as DateTimePicker } from ${JSON.stringify(filename('packages/ui/src/date-time-picker.tsx'))};`,
              `export { Dialog } from ${JSON.stringify(filename('packages/ui/src/dialog.tsx'))};`,
              `export { HozoChip as Chip } from ${JSON.stringify(filename('packages/ui/src/chip.tsx'))};`,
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
              `export { SortButton } from ${JSON.stringify(filename('packages/patterns/src/sort-button.native.tsx'))};`,
              `export { nextTableSort } from ${JSON.stringify(filename('packages/patterns/src/table-sort.ts'))};`,
              `export { WindowedTable } from ${JSON.stringify(filename('packages/patterns/src/windowed-table.native.tsx'))};`,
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
              `export { HozoDateRangePicker as DateRangePicker } from ${JSON.stringify(filename('packages/form/src/date-range-picker.native.tsx'))};`,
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
              `export { useHozoNativeControls } from ${JSON.stringify(filename('packages/behaviors/src/native-controls.ts'))};`,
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
              // What NumberInput, Progress and the catalogue read their strings from.
              `export { useHozoI18n, useHozoMessage } from ${JSON.stringify(filename('packages/behaviors/src/i18n.ts'))};`,
              `export { hozoBaseMessages } from ${JSON.stringify(filename('packages/behaviors/src/messages/base.ts'))};`,
              `export { hozoA2uiMessages } from ${JSON.stringify(filename('packages/behaviors/src/messages/a2ui.ts'))};`,
              `export { Button, TextInput } from ${JSON.stringify(filename('packages/primitives/src/foundation.native.tsx'))};`,
              `export { HozoChip as Chip } from ${JSON.stringify(filename('packages/patterns/src/chip.native.tsx'))};`,
              `export { Image, ScrollView, View, Text } from 'react-native';`,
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
                /^@hozo\/(?:core|engine)\/generated\/(text-inheritance-protocol|text-size-context|native-collection|interactive|authored-edges|class-resolver|gap-styles|image-source|shadow-slots|spread-styles|transform-slots)$/,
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
                /^@hozo\/(?:core|primitives)\/generated\/(button-props|pressable|view|link|text|text-input|text-size|spaced|native-disabled|inherited-leaves|text-run)$/,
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
                /[/\\](?:ui[/\\]src[/\\](?:accordion|button|calendar-day|card|chip|code-block|date-picker|date-range-picker|date-time-picker|dialog|field|input|listbox|markdown|native-select|radio|slider|stack|status|tabs|text-area|time-picker|toggle)|a2ui[/\\]src[/\\](?:(?:hozo|charts)-catalog|basic-[a-z]+))\.tsx$/,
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
          Image: (props) => React.createElement('NativeImage', props),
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
          Keyboard: {
            dismiss() {},
            metrics: () => undefined,
            addListener: () => ({ remove() {} }),
          },
          Linking: { openURL: async (url) => opened.push(url) },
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
      if (name === '@hozo/engine/generated/safe-area') {
        return { useHozoProvidedSafeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }
      }
      if (name === '@hozo/media') return { Video: 'Video' }
      if (name === '@hozo/media/audio') return { Audio: 'Audio' }
      if (name === '@hozo/svg') {
        // Keep the real Native chart layout; only its final drawing hosts are strings.
        return Object.fromEntries(
          ['Circle', 'Defs', 'G', 'Icon', 'Line', 'Path', 'Pattern', 'Rect', 'Svg', 'SvgText'].map(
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
  return { ...mod.exports, tokenHex, darkTokenHex, scheme, announcements, opened }
}
