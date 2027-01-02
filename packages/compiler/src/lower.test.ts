import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { compileWidget, createCompiler } from './index.ts'
import {
  bindsUsedName,
  foldedPrimitiveCalls,
  generatedRuntimeImports,
  lowerModule,
  namespaceHozoClasses,
  referencesHozoPrimitive,
} from './lower.ts'

/** Every test names its files relative to this, as a project does. */
const ROOT = ''

const file = 'Page.tsx'
const compiler = createCompiler()

test('language follows JSX spread order on DOM hosts and stays an RN prop on Native', () => {
  const source = `import { Text } from '@hozo/core'
    export const Label = ({ props, locale }) =>
      <Text {...props} accessibilityLanguage={locale}>組物</Text>`
  const web = compiler.compile(source)[0]!.jsx
  assert.match(web, /<span.*hozoViewDomProps.*lang=\{locale\}/)
  const before = source.replace(
    '{...props} accessibilityLanguage={locale}',
    'accessibilityLanguage="en" {...props}',
  )
  assert.match(compiler.compile(before)[0]!.jsx, /<span.*lang=\{"en"\}.*hozoViewDomProps/)
  const native = compiler.compileNative(source)[0]!.jsx
  assert.match(native, /accessibilityLanguage=\{locale\}/)
  assert.doesNotMatch(native, / lang=/)
})

test('the actual UI Combobox wrapper keeps its public alias free for generated runtime imports', () => {
  const source = readFileSync(new URL('../../ui/src/combobox.tsx', import.meta.url), 'utf8')
  const output = lowerModule(source, 'Combobox.tsx', 'Combobox.tsx', compiler, ROOT)
  assert.ok(output)
  assert.match(output.code, /import \{ HozoCombobox \} from '@hozo\/core\/generated\/combobox'/)
  assert.match(output.code, /StyledCombobox as HozoCombobox/)
})

test('the actual UI Listbox wrapper keeps its public aliases free for generated runtime imports', () => {
  const source = readFileSync(new URL('../../ui/src/listbox.tsx', import.meta.url), 'utf8')
  const output = lowerModule(source, 'Listbox.tsx', 'Listbox.tsx', compiler, ROOT)
  assert.ok(output)
  assert.match(output.code, /import \{ HozoListbox \} from '@hozo\/core\/generated\/listbox'/)
  assert.match(output.code, /StyledListbox as HozoListbox/)
})

test('the actual UI Menu wrapper preserves its public aliases beside the generated runtime import', () => {
  const source = readFileSync(new URL('../../ui/src/menu.tsx', import.meta.url), 'utf8')
  const output = lowerModule(source, 'Menu.tsx', 'Menu.tsx', compiler, ROOT)
  assert.ok(output)
  assert.match(output.code, /import \{ HozoMenu \} from '@hozo\/core\/generated\/menu'/)
  assert.match(output.code, /StyledMenu as HozoMenu/)
})

test('the actual UI Button translates its rest spread for the element it was decided into', () => {
  // #1096. The spread carries `onPress`; raw, the `<button>` ignored it and
  // the button did nothing when clicked. Only the weekly packed consumer saw.
  const source = readFileSync(new URL('../../ui/src/button.tsx', import.meta.url), 'utf8')
  const output = lowerModule(source, 'Button.tsx', 'Button.tsx', compiler, ROOT)
  assert.ok(output)
  assert.doesNotMatch(output.code, /hozoDomProps\(rest\)/)
  assert.match(
    output.code,
    /\{\.\.\.hozoButtonDomProps\(rest\)\}>\{before\}\{children\}\{after\}<\/button>/,
  )
  assert.match(
    output.code,
    /\{\.\.\.hozoLinkDomProps\(rest, \(disabled\)\)\} href=\{href\}>\{before\}\{children\}\{after\}<\/a>/,
  )
  assert.match(
    output.code,
    /import \{ hozoButtonDomProps, hozoLinkDomProps \} from '@hozo\/core\/generated\/button-dom-props'/,
  )
})

test('the actual UI Input translates its rest spread, so its onChangeText is called', () => {
  // #1118. The spread carries `onChangeText`; raw, the `<input>` ignored it
  // and a controlled Input was reset on every keystroke.
  const source = readFileSync(new URL('../../ui/src/input.tsx', import.meta.url), 'utf8')
  const output = lowerModule(source, 'Input.tsx', 'Input.tsx', compiler, ROOT)
  assert.ok(output)
  assert.doesNotMatch(output.code, /hozoDomProps\(rest\)/)
  assert.match(output.code, /<input [^>]*\{\.\.\.hozoTextInputDomProps\(rest\)\}/)
  assert.match(output.code, /<textarea [^>]*\{\.\.\.hozoTextInputDomProps\(rest, true\)\}/)
  assert.match(
    output.code,
    /import \{ hozoTextInputDomProps \} from '@hozo\/core\/generated\/text-input-dom-props'/,
  )
})

test("a TextInput's named keyboard props go through the translation, not onto the DOM", () => {
  // #2660. Raw, onKeyPress ran on `keypress`, which never fires for Escape,
  // and onSubmitEditing was an attribute nothing read.
  const source = [
    "import { TextInput } from '@hozo/core'",
    'export function Name({ onKey, submit }) {',
    '  return <TextInput accessibilityLabel="Name" onKeyPress={onKey} onSubmitEditing={submit} />',
    '}',
  ].join('\n')
  const output = lowerModule(source, 'Name.tsx', 'Name.tsx', compiler, ROOT)
  assert.ok(output)
  assert.ok(
    output.code.includes(
      '{...hozoTextInputDomProps({ onKeyPress: (onKey), onSubmitEditing: (submit) })}',
    ),
    output.code,
  )
  assert.doesNotMatch(output.code, / onKeyPress=| onSubmitEditing=/)
  assert.match(
    output.code,
    /import \{ hozoTextInputDomProps \} from '@hozo\/core\/generated\/text-input-dom-props'/,
  )
})

test('compiled TextInput merges caret and style inputs before DOM translation', () => {
  const source = [
    "import { TextInput } from '@hozo/core'",
    'export const field = <TextInput {...base()} cursorColor="green" {...override()} />',
  ].join('\n')
  const output = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(output)
  assert.match(
    output.code,
    /import \{ hozoTextInputDomProps \} from '@hozo\/core\/generated\/text-input-dom-props'/,
  )
  const expression = output.code.match(/\{\.\.\.(hozoTextInputDomProps\(.*\))\}/)?.[1]
  assert.ok(expression, output.code)
  const evaluate = new Function('hozoTextInputDomProps', 'base', 'override', `return ${expression}`)
  const calls: string[] = []
  const value: unknown = evaluate(
    (props: unknown) => props,
    () => {
      calls.push('base')
      return { style: [{ marginTop: 4 }], cursorColor: 'red', selectionColor: 'blue' }
    },
    () => {
      calls.push('override')
      return { cursorColor: undefined }
    },
  )
  assert.deepEqual(calls, ['base', 'override'])
  assert.deepEqual(value, {
    cursorColor: undefined,
    selectionColor: 'blue',
    style: [{ marginTop: 4 }],
  })
})

test('a View or Image wrapper translates its rest spread, so its accessibility label survives', () => {
  // #1122. Raw, `accessibilityLabel` and `testID` reached the `<div>` as
  // unknown attributes, and the element had no accessible name.
  const source = [
    "import { Image, View } from '@hozo/core'",
    'export function Box(props) { return <View {...props}>x</View> }',
    'export function Picture(props) { return <Image {...props} /> }',
  ].join('\n')
  const output = lowerModule(source, 'Box.tsx', 'Box.tsx', compiler, ROOT)
  assert.ok(output)
  assert.doesNotMatch(output.code, /hozoDomProps\(/)
  assert.match(output.code, /<div [^>]*\{\.\.\.hozoViewDomProps\(props\)\}/)
  assert.match(output.code, /<img \{\.\.\.hozoImageDomProps\(props\)\}/)
  assert.match(
    output.code,
    /import \{ hozoImageDomProps, hozoViewDomProps \} from '@hozo\/core\/generated\/view-dom-props'/,
  )
})

test('a prop written after a spread still wins over the spread, translated or kept', () => {
  // #1127. The modeled props are emitted before the spread, so the keys the
  // author wrote after it are taken out of it. The emitted spread is
  // evaluated here and the module is parsed. The translator is passed as
  // the identity: what is under test is which keys reach it, and the real
  // one lives in a package this one does not depend on (its own tests cover
  // the translation).
  const hozoViewDomProps = (props: unknown) => props
  const source = [
    "import { View } from '@hozo/core'",
    'export function Box(props) { return <View accessibilityLabel="x" {...props} testID="t">x</View> }',
  ].join('\n')
  const output = lowerModule(source, 'Box.tsx', 'Box.tsx', compiler, ROOT)
  assert.ok(output)
  assert.equal(compiler.compileNativeModule(output.code).syntaxDiagnostics.length, 0)
  const spread = /\{\.\.\.(hozoViewDomProps\(.*?\?\? \{\}\)\))\}/.exec(output.code)?.[1]
  assert.ok(spread, output.code)
  const evaluate = new Function('hozoViewDomProps', 'props', `return ${spread}`)
  const dom = evaluate(hozoViewDomProps, { testID: 'from-props', accessibilityLabel: 'from-props' })
  // The later `testID` is the author's; the earlier label is the spread's.
  assert.deepEqual(dom, { accessibilityLabel: 'from-props' })
  assert.match(output.code, /data-testid=\{"t"\}/)
  // A spread of null still spreads nothing.
  assert.deepEqual(evaluate(hozoViewDomProps, null), {})

  // A spread with no props after it is left alone.
  const plain = lowerModule(
    "import { View } from '@hozo/core'\nexport function Box(props) { return <View {...props}>x</View> }",
    'Box.tsx',
    'Box.tsx',
    compiler,
    ROOT,
  )
  assert.match(plain?.code ?? '', /\{\.\.\.hozoViewDomProps\(props\)\}/)
})

test('generated names import from one leaf each, through core unless the owner is opt-in', () => {
  assert.equal(
    generatedRuntimeImports([
      'HozoView',
      'HozoGrid',
      'HozoFlatList',
      'HozoDetails',
      'HozoRuby',
      'HozoDialog',
      'HozoScrollView',
      'HozoModal',
    ]),
    "import { HozoDialog } from '@hozo/core/generated/dialog'\n" +
      "import { HozoDetails } from '@hozo/core/generated/disclosure'\n" +
      "import { HozoFlatList } from '@hozo/core/generated/flat-list'\n" +
      "import { HozoGrid } from '@hozo/core/generated/grid'\n" +
      "import { HozoRuby } from '@hozo/core/generated/ruby'\n" +
      "import { HozoScrollView } from '@hozo/core/generated/scroll-view'\n" +
      "import { HozoView } from '@hozo/core/generated/view'\n" +
      "import { HozoModal } from '@hozo/rn-compat/generated/modal'\n",
  )
})

test('generated Web runtime imports preserve the client directive prologue', () => {
  const prologue = "// 日本語\n'use client'\n'use strict';"
  const source = `${prologue}\nimport { Dialog } from '@hozo/core'\nexport const Page=()=> <Dialog visible/>`
  const lowered = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(lowered)
  assert.ok(lowered.code.startsWith(`${prologue}\nimport { HozoDialog }`), lowered.code)
})

// #670. The issue's repro: a component that takes the name the lowered
// Dialog imports. The bundler used to reject the *generated* import line.
test('a module that binds a name lowering imports is refused, naming the binding', () => {
  const source =
    `import { Dialog } from '@hozo/core'\n` +
    `export function HozoDialog({ children }) {\n` +
    `  return <Dialog visible>{children}</Dialog>\n` +
    `}\n`
  assert.throws(
    () => lowerModule(source, file, file, compiler, ROOT),
    (error: Error) =>
      error.message.includes('RUNTIME_IMPORT_COLLISION') &&
      error.message.includes('binds `HozoDialog`') &&
      error.message.includes('@hozo/core/generated/dialog') &&
      error.message.includes('export { StyledDialog as HozoDialog }'),
  )
})

test('the export-alias workaround compiles, and imports the name once', () => {
  const source =
    `import { Dialog } from '@hozo/core'\n` +
    `function StyledDialog({ children }) {\n` +
    `  return <Dialog visible>{children}</Dialog>\n` +
    `}\n` +
    `export { StyledDialog as HozoDialog }\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(lowered)
  assert.equal(lowered.code.match(/import \{ HozoDialog \}/g)?.length, 1)
})

test('a comment or a string naming the import is not a binding', () => {
  // Parsed, not searched: the reason `topLevelBindings` lives in the parser.
  const source =
    `import { Dialog } from '@hozo/core'\n` +
    `// was: export function HozoDialog() {}\n` +
    `const note = 'class HozoDialog {}'\n` +
    `export function Confirm({ children }) {\n` +
    `  return <Dialog visible>{children}</Dialog>\n` +
    `}\n`
  assert.ok(lowerModule(source, file, file, compiler, ROOT))
})

// #2573: importing a Hozo component under its own `Hozo*` name is the natural
// way to wrap it while keeping the short public name for the wrapper.
test('importing CommandPalette as HozoCommandPalette from @hozo/core compiles cleanly (#2573)', () => {
  const source =
    `import { CommandPalette as HozoCommandPalette } from "@hozo/core";\n\n` +
    `export function CommandPalette(props) {\n` +
    `  return <HozoCommandPalette {...props} className="p-4" />;\n` +
    `}\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(lowered)
  assert.match(
    lowered.code,
    /import \{ HozoCommandPalette \} from '@hozo\/core\/generated\/command-palette'/,
  )
  assert.doesNotMatch(lowered.code, /from ["']@hozo\/core["']/)
  assert.equal(lowered.code.match(/import \{ HozoCommandPalette \}/g)?.length, 1)
  assert.match(lowered.code, /<HozoCommandPalette\b/)
})

test('stripping a superseded Hozo* import alias preserves sibling and type specifiers (#2573)', () => {
  const source =
    `import { Alert as AlertPattern, CommandPalette as HozoCommandPalette, type CommandPaletteProps } from '@hozo/patterns';\n` +
    `import { View } from '@hozo/core';\n` +
    `export function CommandPalette(props: CommandPaletteProps) {\n` +
    `  return (\n` +
    `    <View className="p-2">\n` +
    `      <AlertPattern>\n` +
    `        <HozoCommandPalette {...props} className="p-4" />\n` +
    `      </AlertPattern>\n` +
    `    </View>\n` +
    `  );\n` +
    `}\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(lowered)
  assert.match(
    lowered.code,
    /import \{ HozoCommandPalette \} from '@hozo\/core\/generated\/command-palette'/,
  )
  assert.match(
    lowered.code,
    /import \{ Alert as AlertPattern, type CommandPaletteProps \} from '@hozo\/patterns';/,
  )
  assert.doesNotMatch(lowered.code, /CommandPalette as HozoCommandPalette/)
})

test('importing Dialog as HozoDialog from @hozo/patterns compiles cleanly (#2573)', () => {
  const source =
    `import { Dialog as HozoDialog } from '@hozo/patterns'\n` +
    `export function Dialog(props) {\n` +
    `  return <HozoDialog {...props} className="p-4" />\n` +
    `}\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(lowered)
  assert.match(lowered.code, /import \{ HozoDialog \} from '@hozo\/core\/generated\/dialog'/)
  assert.doesNotMatch(lowered.code, /from '@hozo\/patterns'/)
})

test('colliding non-Hozo or mismatched import alias gives import-rename guidance (#2573)', () => {
  const foreign =
    `import { OtherPalette as HozoCommandPalette } from './other-palette'\n` +
    `import { CommandPalette } from '@hozo/core'\n` +
    `export function Page(props) {\n` +
    `  return <><HozoCommandPalette /><CommandPalette {...props} className="p-4" /></>\n` +
    `}\n`
  assert.throws(
    () => lowerModule(foreign, file, file, compiler, ROOT),
    (error: Error) =>
      error.message.includes('RUNTIME_IMPORT_COLLISION') &&
      error.message.includes('binds `HozoCommandPalette` via an import') &&
      error.message.includes("from './other-palette'") &&
      error.message.includes('Rename this import binding') &&
      !error.message.includes('Declare your component under another name'),
  )

  const mismatched =
    `import { Dialog as HozoCommandPalette, CommandPalette } from '@hozo/core'\n` +
    `export function Page(props) {\n` +
    `  return <><HozoCommandPalette open /><CommandPalette {...props} className="p-4" /></>\n` +
    `}\n`
  assert.throws(
    () => lowerModule(mismatched, file, file, compiler, ROOT),
    (error: Error) =>
      error.message.includes('RUNTIME_IMPORT_COLLISION') &&
      error.message.includes('Rename this import binding'),
  )
})

test('lowers a component and namespaces its classes', () => {
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function Page() { return <View className="p-4">x</View> }\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)

  assert.ok(lowered)
  assert.match(lowered.code, /<div/)
  assert.match(lowered.code, /hozo-[a-z0-9]+-r0-0\b/)
  assert.match(lowered.css, /\.hozo-[a-z0-9]+-r0-0\b/)
  assert.equal(lowered.cssFileName, 'Page.tsx.hozo.css')
})

test('an authoring import that binds a name still used survives lowering (#983)', () => {
  // `@hozo/ui`'s Alert: the Badge lowers, the pattern does not, and the
  // pattern's import is not a primitive name the old check knew to keep.
  const source =
    `import { Badge } from '@hozo/core'\n` +
    `import { Alert as AlertPattern } from '@hozo/patterns'\n` +
    `export const A = () => <AlertPattern live="polite">x</AlertPattern>\n` +
    `export const B = () => <Badge className="p-1">y</Badge>\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(lowered)
  assert.match(lowered.code, /import \{ Alert as AlertPattern \} from '@hozo\/patterns'/)
  assert.doesNotMatch(lowered.code, /import \{ Badge \} from '@hozo\/core'/)
  assert.equal(bindsUsedName("import { type A, B as C } from 'x'", 'C()'), true)
  assert.equal(bindsUsedName("import { type A, B as C } from 'x'", 'A B'), false)
})

test('leaves alone what it has nothing to do with', () => {
  assert.equal(lowerModule('export const x = 1\n', file, file, compiler, ROOT), undefined)
  const notTsx = "import { View } from '@hozo/core'\n"
  assert.equal(lowerModule(notTsx, 'a.ts', 'a.ts', compiler, ROOT), undefined)
})

test('unloweredReactNativeJsx error policy refuses a direct React Native JSX binding left in Web output', () => {
  const source = `import { SectionList as Rows } from 'react-native'
export const Page = () => <Rows sections={sections} renderItem={renderItem} />
`

  assert.equal(lowerModule(source, file, file, compiler, ROOT), undefined)
  assert.throws(
    () =>
      lowerModule(source, file, file, compiler, ROOT, undefined, {
        unloweredReactNativeJsx: 'error',
      }),
    /UNLOWERED_REACT_NATIVE_JSX: Web output still contains JSX backed directly by 'react-native' after lowering: SectionList as Rows/,
  )
})

test('unloweredReactNativeJsx warn policy emits a warning diagnostic and does not throw', () => {
  const source = `import { SectionList as Rows } from 'react-native'
export const Page = () => <Rows sections={sections} renderItem={renderItem} />
`

  const lowered = lowerModule(source, file, file, compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'warn',
  })
  assert.ok(lowered)
  assert.equal(lowered.diagnostics.length, 1)
  assert.equal(lowered.diagnostics[0]?.code, 'UNLOWERED_REACT_NATIVE_JSX')
  assert.equal(lowered.diagnostics[0]?.severity, 'warning')
  assert.match(
    lowered.diagnostics[0]?.message ?? '',
    /Web output still contains JSX backed directly by 'react-native' after lowering: SectionList as Rows/,
  )
})

test('unloweredReactNativeJsx accepts supported bindings and ignores non-JSX mentions', () => {
  const source = `import { View, SectionList } from 'react-native'
type Props = { component?: typeof SectionList }
// <SectionList> in documentation is not rendered JSX.
export const Page = () => <View />
`

  const lowered = lowerModule(source, file, file, compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })
  assert.ok(lowered)
  assert.match(lowered.code, /<div/)
})

test('unloweredReactNativeJsx rehomes StyleSheet while preserving values and types', () => {
  const source = `import { useMemo } from 'react'
import { type ViewStyle, StyleSheet as Sheet, View } from 'react-native'
const styles = Sheet.create({ card: { padding: 4 } })
export const Page = () => <View style={useMemo(() => styles.card, [])} />
`
  const lowered = lowerModule(source, file, file, compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ useMemo \} from 'react'/)
  assert.match(lowered.code, /import \{ type ViewStyle, View \} from 'react-native'/)
  assert.match(lowered.code, /import \{ StyleSheet as Sheet \} from '@hozo\/rn-compat'/)
  assert.match(lowered.code, /Sheet\.create/)
})

test('unloweredReactNativeJsx API lowering also transforms non-JSX TypeScript modules', () => {
  const source = `import { StyleSheet } from 'react-native'
export const flatten = StyleSheet.flatten
`
  const lowered = lowerModule(source, 'styles.ts', 'styles.ts', compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /from '@hozo\/rn-compat'/)
  assert.equal(lowered.css, '')
  assert.equal(lowered.needsClientBoundary, false)
})

test('unloweredReactNativeJsx API lowering can move more than one owned runtime value', () => {
  const source = `import { Keyboard, Platform, StyleSheet, View } from 'react-native'
const styles = StyleSheet.create({ card: { padding: Platform.select({ web: 8, default: 4 }) } })
export const Page = () => <View onClick={() => Keyboard.dismiss()} style={styles.card} />
`
  const lowered = lowerModule(source, file, file, compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ View \} from 'react-native'/)
  assert.match(lowered.code, /import \{ Keyboard, Platform, StyleSheet \} from '@hozo\/rn-compat'/)
})

test('unloweredReactNativeJsx rehomes viewport values and preserves dimension types', () => {
  const source = `import { Dimensions, type ScaledSize, useWindowDimensions as useSize } from 'react-native'
export const initial: ScaledSize = Dimensions.get('window')
export const useWidth = () => useSize().width
`
  const lowered = lowerModule(source, 'viewport.ts', 'viewport.ts', compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ type ScaledSize \} from 'react-native'/)
  assert.match(
    lowered.code,
    /import \{ Dimensions, useWindowDimensions as useSize \} from '@hozo\/rn-compat'/,
  )
  assert.match(lowered.code, /Dimensions\.get\('window'\)/)
  assert.match(lowered.code, /useSize\(\)\.width/)
})

test('unloweredReactNativeJsx rehomes useColorScheme and preserves its type', () => {
  const source = `import { type ColorSchemeName, useColorScheme as useTheme } from 'react-native'
export const current: () => ColorSchemeName = useTheme
`
  const lowered = lowerModule(source, 'theme.ts', 'theme.ts', compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ type ColorSchemeName \} from 'react-native'/)
  assert.match(lowered.code, /import \{ useColorScheme as useTheme \} from '@hozo\/rn-compat'/)
  assert.match(lowered.code, /current: \(\) => ColorSchemeName = useTheme/)
})

test('unloweredReactNativeJsx rehomes the AccessibilityInfo value', () => {
  const source = `import { AccessibilityInfo, type AccessibilityChangeEvent } from 'react-native'
export type Event = AccessibilityChangeEvent
export const reduced = AccessibilityInfo.isReduceMotionEnabled()
`
  const lowered = lowerModule(source, 'a11y.ts', 'a11y.ts', compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ type AccessibilityChangeEvent \} from 'react-native'/)
  assert.match(lowered.code, /import \{ AccessibilityInfo \} from '@hozo\/rn-compat'/)
  assert.match(lowered.code, /AccessibilityInfo\.isReduceMotionEnabled\(\)/)
})

test('unloweredReactNativeJsx rehomes PanResponder outside the canonical facade', () => {
  const source = `import { PanResponder, View } from 'react-native'
const pan = PanResponder.create({ onMoveShouldSetPanResponder: () => true })
export const Drag = () => <View {...pan.panHandlers} />
`
  const lowered = lowerModule(source, 'drag.tsx', 'drag.tsx', compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ PanResponder \} from '@hozo\/rn-compat'/)
  assert.match(lowered.code, /PanResponder\.create/)
})

test('unloweredReactNativeJsx rehomes a TextInput that remains a canonical component value', () => {
  const source = `import { TextInput, View } from 'react-native'
const Field = makeField(TextInput)
export const Page = () => <View><TextInput accessibilityLabel="Name" /><Field /></View>
`
  const lowered = lowerModule(source, file, file, compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ View \} from 'react-native'/)
  assert.match(lowered.code, /import \{ TextInput \} from '@hozo\/core'/)
  assert.match(lowered.code, /const Field = makeField\(TextInput\)/)
  assert.match(lowered.code, /<input aria-label=\{"Name"\}/)
  assert.equal(lowered.needsClientBoundary, false)
})

test('unloweredReactNativeJsx rehomes a Pressable wrapped as a canonical component value', () => {
  const source = `import { Pressable, View } from 'react-native'
const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
export const Page = () => <View><Pressable onPress={save} /><AnimatedPressable /></View>
`
  const lowered = lowerModule(source, file, file, compiler, ROOT, undefined, {
    unloweredReactNativeJsx: 'error',
  })!
  assert.match(lowered.code, /import \{ View \} from 'react-native'/)
  assert.match(lowered.code, /import \{ Pressable \} from '@hozo\/core'/)
  assert.match(lowered.code, /createAnimatedComponent\(Pressable\)/)
  assert.doesNotMatch(lowered.code, /<Pressable\b/)
})

test('unloweredReactNativeJsx identifies namespace JSX by its imported root', () => {
  const source = `import * as RN from 'react-native'
export const Page = () => <RN.SectionList sections={sections} renderItem={renderItem} />
`

  assert.throws(
    () =>
      lowerModule(source, file, file, compiler, ROOT, undefined, {
        unloweredReactNativeJsx: 'error',
      }),
    /UNLOWERED_REACT_NATIVE_JSX: Web output still contains JSX backed directly by 'react-native' after lowering: \* as RN/,
  )
})

test('normalizes React Native style props only on lowered DOM elements', () => {
  const source = `import { View } from 'react-native'
const props = { id: 'card' }
export function Page() {
  return <View style={[{ padding: 4 }, false, { padding: 8 }]} {...props} />
}
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.match(
    lowered.code,
    /style=\{hozoDomStyle\(\[\{ padding: 4 \}, false, \{ padding: 8 \}\]\)\}/,
  )
  // The spread is a View's, so it is translated as one (#1122).
  assert.match(lowered.code, /\{\.\.\.hozoViewDomProps\(props\)\}/)
  assert.match(lowered.code, /import \{ hozoDomStyle \} from '@hozo\/core\/generated\/dom-style'/)
  assert.match(
    lowered.code,
    /import \{ hozoViewDomProps \} from '@hozo\/core\/generated\/view-dom-props'/,
  )
})

test('adds no DOM style runtime to an element without inline style or prop spreads', () => {
  const source = `import { View } from 'react-native'
export function Page() { return <View className="p-4" /> }
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.doesNotMatch(lowered.code, /hozoDom(?:Props|Style)/)
})

test('a derived module gets its own companion stylesheet', () => {
  // Route-splitting frameworks transform several query-qualified modules
  // from one source file, and each owns different JSX -- one shared path
  // would let the last transform overwrite the others' CSS.
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function Page() { return <View className="p-4">x</View> }\n`
  const plain = lowerModule(source, file, file, compiler, ROOT)!
  const derived = lowerModule(source, `${file}?ssr=true`, file, compiler, ROOT)!
  assert.notEqual(plain.cssFileName, derived.cssFileName)
  assert.match(derived.cssFileName, /^Page\.tsx\..+\.hozo\.css$/)
})

test('keeps the @hozo/core import when a primitive survived lowering', () => {
  // Regression, and it broke at *runtime* rather than at build: a stray
  // template literal turned `\b` into a backspace character, so the word
  // boundary matched nothing, `referencesHozoPrimitive` answered "no" for
  // every input, and the import was stripped out from under a
  assert.ok(referencesHozoPrimitive('const Label = Text\n'))
  assert.ok(!referencesHozoPrimitive('const x = 1\n'))
  // A word match, so a longer identifier that merely contains one is not
  // a reference.
  assert.ok(!referencesHozoPrimitive('const ViewModel = 1\n'))

  const source =
    `import { Text, View } from '@hozo/core'\n` +
    `const Label = Text\n` +
    `export function Page() { return <View className="p-4">x</View> }\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.ok(lowered.code.includes('@hozo/core'), 'the import a survivor needs was stripped')
})

test('the import survives even when lowering left nothing using it', () => {
  // Not an oversight: the import statement is part of the text
  // `referencesHozoPrimitive` searches, so it always finds one. What
  // removes the module from the bundle is the bundler's own
  // unused-specifier elision, which cannot be wrong the way a regex can.
  // Asserted so that a future attempt to make the strip "work" has to
  // face what it would break.
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function Page() { return <View className="p-4">x</View> }\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.ok(lowered.code.includes('@hozo/core'))
  assert.ok(!/<View/.test(lowered.code), 'the tag itself should be gone')
})

test('namespacing leaves the shared base class alone', () => {
  assert.equal(namespaceHozoClasses('hozo-view hozo-0', 2, 'abc'), 'hozo-view hozo-abc-r2-0')
})

test('lowers Canvas paint classes without treating the scene as semantic DOM', () => {
  const source = `import { Canvas } from '@hozo/canvas'
export function Chart() {
  return <Canvas decorative width={100} height={40}>
    <Canvas.Rect className="fill-blue-500 stroke-red-500 stroke-2 opacity-50" width={100} height={40} />
  </Canvas>
}
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.ok(lowered)
  assert.match(lowered.code, /<Canvas decorative/)
  assert.match(
    lowered.code,
    /<Canvas\.Rect fill="oklch\(62\.3% 0\.214 259\.815\)" stroke="oklch\(63\.7% 0\.237 25\.331\)" strokeWidth=\{2\} opacity=\{0\.5\}/,
  )
  assert.equal(lowered.css, '')
})

test('Canvas paint survives inside a semantic root that is rewritten afterward', () => {
  const source = `import { View } from '@hozo/core'
import { Canvas } from '@hozo/canvas'
export function Chart() {
  return <View className="p-4"><Canvas decorative width={20} height={20}><Canvas.Circle className="fill-blue-500" cx={10} cy={10} radius={8} /></Canvas></View>
}
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.match(lowered.code, /<div[^>]*><Canvas decorative/)
  assert.match(lowered.code, /<Canvas\.Circle fill="oklch\(62\.3% 0\.214 259\.815\)"/)
})

test('diagnoses Canvas classes that have no paint-prop lowering', () => {
  const source = `import { Canvas } from '@hozo/canvas'
const Chart = () => <Canvas decorative><Canvas.Rect className={active ? 'fill-blue-500' : 'fill-gray-500'} width={1} height={1} /></Canvas>
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.equal(lowered.code, source)
  assert.equal(lowered.diagnostics[0]?.code, 'CANVAS_CLASS_NOT_LOWERED')
})

test('Canvas paint resolves alpha modifiers and rejects unknown or inherited colour tokens', () => {
  const source = `import { Canvas } from '@hozo/canvas'
export function Chart() {
  return (
    <Canvas decorative width={20} height={20}>
      <Canvas.Rect className="fill-blue-500/50 stroke-black/25" width={10} height={10} />
      <Canvas.Rect className="fill-unknown-999 fill-current stroke-inherit" width={10} height={10} />
    </Canvas>
  )
}
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.match(
    lowered.code,
    /<Canvas\.Rect fill="oklch\(62\.3% 0\.214 259\.815 \/ 0\.5\)" stroke="rgba\(0, 0, 0, 0\.25\)"/,
  )
  assert.doesNotMatch(lowered.code, /var\(--hozo-color-|hozo-unresolved:/)
  assert.equal(lowered.diagnostics.length, 1)
  assert.equal(lowered.diagnostics[0]?.code, 'CANVAS_CLASS_NOT_LOWERED')
})

test('Canvas lowers RoundedRect radius and Group opacity/2D transform classes', () => {
  const source = `import { Canvas } from '@hozo/canvas'
export function Chart() {
  return (
    <Canvas decorative width={100} height={100}>
      <Canvas.Group className="opacity-75 translate-x-4 rotate-45 scale-110">
        <Canvas.RoundedRect className="fill-blue-500 rounded-lg" width={20} height={10} />
      </Canvas.Group>
    </Canvas>
  )
}
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.equal(lowered.diagnostics.length, 0)
  assert.match(
    lowered.code,
    /<Canvas\.Group opacity=\{0\.75\} transform=\{\{ translateX: 16, scaleX: 1\.1, scaleY: 1\.1, rotate: 45 \}\}>/,
  )
  assert.match(
    lowered.code,
    /<Canvas\.RoundedRect fill="oklch\(62\.3% 0\.214 259\.815\)" radius=\{8\}/,
  )
})

test('Canvas lowers Text typography, colour, alignment, and maxWidth classes', () => {
  const source = `import { Canvas } from '@hozo/canvas'
export function Label() {
  return (
    <Canvas decorative width={200} height={40}>
      <Canvas.Text className="text-blue-500 text-lg font-bold italic text-center max-w-xs" text="Total" x={100} y={20} />
    </Canvas>
  )
}
`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.equal(lowered.diagnostics.length, 0)
  assert.match(
    lowered.code,
    /<Canvas\.Text fill="oklch\(62\.3% 0\.214 259\.815\)" fontSize=\{18\} lineHeight=\{1\.555556\} fontWeight="700" fontStyle="italic" textAlign="center" maxWidth=\{320\}/,
  )
})

test('two modules never answer to the same class name', () => {
  // The assertion that was missing, and it would have failed from the day
  // the second example was written. Class names were namespaced per root
  // and not per module, so every file started again at `hozo-r0-0` and the
  // companion stylesheets all land in one document. In the Storybook demo
  // six of them defined `.hozo-r0-8` with six unrelated rule sets, and an
  // `<article>` whose only class was `space-y-2` rendered on the
  // destructive button's red.
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function A() { return <View className="p-4"><View className="gap-2" /></View> }\n`
  const first = lowerModule(source, 'src/A.tsx', 'src/A.tsx', compiler, ROOT)!
  const second = lowerModule(source, 'src/B.tsx', 'src/B.tsx', compiler, ROOT)!

  const names = (css: string) => new Set(css.match(/hozo-[\w-]+/g) ?? [])
  const shared = [...names(first.css)].filter((name) => names(second.css).has(name))
  // `hozo-view` and its wordless siblings are the intentionally shared
  // base classes; anything carrying digits is one module's own.
  assert.deepEqual(
    shared.filter((name) => /\d/.test(name)),
    [],
    'two modules produced the same generated class name',
  )
  assert.ok(shared.includes('hozo-view'), 'the shared base class stopped being shared')
})

test('the same source compiles to the same class names on any machine', () => {
  // Keyed on the path relative to the project root, not the absolute id.
  // Hashing the id would have been less code and would have made a
  // checkout's location part of its output -- CI and a developer's machine
  // producing different CSS for the same commit.
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function A() { return <View className="p-4" /> }\n`
  const a = '/home/dev/app'
  const b = '/ci/build/9'
  const here = lowerModule(source, `${a}/src/A.tsx`, `${a}/src/A.tsx`, compiler, a)!
  const there = lowerModule(source, `${b}/src/A.tsx`, `${b}/src/A.tsx`, compiler, b)!
  assert.equal(here.css, there.css)
})

test('a derived module gets class names of its own, not just a stylesheet', () => {
  // Same file, different JSX per query-qualified module. Their stylesheets
  // already had separate paths; without the query in the scope the rules
  // inside them would still have collided.
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function Page() { return <View className="p-4" /> }\n`
  const plain = lowerModule(source, file, file, compiler, ROOT)!
  const derived = lowerModule(source, `${file}?ssr=true`, file, compiler, ROOT)!
  assert.notEqual(plain.css, derived.css)
})

test('a component survives text that is not ASCII', () => {
  // The splice is `slice(0, spanStart) + jsx + slice(spanEnd)`, and the
  // spans arrive from a Rust parser that counts UTF-8 bytes while a
  // JavaScript string is indexed in UTF-16 code units. Every non-ASCII
  // character before the end of a span pushed the cut further right, so
  // the source *after* the component was deleted -- two characters per em
  // dash, ten for a five-character Japanese word.
  //
  // Found by writing one em dash into a Storybook story. Every fixture in
  // this repository was ASCII, so `pnpm test` was 25/25 green with it.
  for (const text of ['a — b — c —', 'こんにちは', 'hi 🚀', 'café']) {
    const source =
      `import { View, Text } from '@hozo/core'\n` +
      `export function Page() {\n` +
      `  return (\n` +
      `    <View className="p-4"><Text className="text-sm">${text}</Text></View>\n` +
      `  )\n` +
      `}\n` +
      `export const after = 1\n`
    const lowered = lowerModule(source, file, file, compiler, ROOT)!
    assert.ok(lowered, text)
    assert.match(lowered.code, /export const after = 1/, `${text}: the tail of the file was eaten`)
    assert.match(lowered.code, /\)\n\}/, `${text}: the function was left unclosed`)
    assert.ok(lowered.code.includes(text), `${text}: the text itself did not survive`)
  }
})

test('text before a component does not shift where it is spliced', () => {
  // `spanStart` is wrong in the same direction, which cuts into the
  // opening tag rather than past the closing one.
  const source =
    `import { View } from '@hozo/core'\n` +
    `export const note = '— — — — —'\n` +
    `export function Page() {\n` +
    `  return <View className="p-4" />\n` +
    `}\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)!
  assert.ok(lowered)
  assert.match(lowered.code, /export const note = '— — — — —'/, 'the string before it was cut')
  assert.match(lowered.code, /return <div /, 'the component did not lower cleanly')
})

/** Compiles one usage and answers the only question these tests ask. */
function needsClient(usage: string): boolean {
  const imports =
    'View, Text, Paragraph, Heading, Section, Article, Nav, List, ListItem, ' +
    'Image, Link, Pressable, Button, TextInput, ScrollView, Dialog, FlatList'
  const source = `import { ${imports} } from '@hozo/core'\nexport function C() { return ${usage} }\n`
  const lowered = lowerModule(source, file, file, compiler, ROOT)
  assert.ok(lowered, `nothing lowered for: ${usage}`)
  return lowered.needsClientBoundary
}

test('the static subset is reported as needing no client boundary', () => {
  // The eleven primitives that lower to markup which runs on a server
  // alone. `apps/landing` renders them from Astro with no `client:`
  // directive and ships no JavaScript; this is the same claim, asked of
  // the compiler rather than of a built page.
  for (const usage of [
    '<View className="p-4" />',
    '<Text className="text-xl">hi</Text>',
    '<Paragraph>hi</Paragraph>',
    '<Heading level={2}>hi</Heading>',
    '<Section><Text>hi</Text></Section>',
    '<Article><Text>hi</Text></Article>',
    '<Nav accessibilityLabel="Primary" />',
    '<List ordered><ListItem>a</ListItem></List>',
    '<Image src="/a.png" alt="A" />',
    '<Link href="/next">go</Link>',
  ]) {
    assert.equal(needsClient(usage), false, usage)
  }
})

test('everything that needs script is reported as needing it', () => {
  // Each for a different reason, which is why they are listed rather than
  // summarised: a runtime import for the first, third and fifth, an event
  // handler on a lowered element for the second and fourth, and for
  // `FlatList` a primitive the Web backend carries rather than lowers --
  // so `@hozo/core`'s own component runs.
  for (const usage of [
    '<Pressable onPress={save}><Text>x</Text></Pressable>',
    '<Button onPress={save}>Save</Button>',
    '<ScrollView><Text>a</Text></ScrollView>',
    '<TextInput value={v} onChangeText={setV} />',
    '<Dialog visible={open}><Text>a</Text></Dialog>',
    '<FlatList data={rows} renderItem={render} />',
  ]) {
    assert.equal(needsClient(usage), true, usage)
  }
})

test('one interactive primitive is enough to need a boundary', () => {
  // The regression the fact exists for. Ten static primitives and a
  // button: in Astro that renders `<button type="button">` with the
  // handler dropped, no error at build or at run time, and a control that
  // looks right and does nothing.
  assert.equal(
    needsClient('<Section><Text>a</Text><Button onPress={save}>Save</Button></Section>'),
    true,
  )
})

// What `foldedPrimitiveCalls` is for: an MDX plugin that was not told
// `jsx: true` hands Hozo function calls instead of JSX. `@astrojs/mdx`
// has no such option to be told (#137).
//
// Most of these now compile -- `Compiler.unfoldJsxCalls` writes them back
// as JSX before lowering reads them, and `@hozo/vite` folds them again on
// the way out. This function is asked of the *un-folded* text, so what it
// still names is what has no JSX spelling at all. The fixture below is the
// input to that, and it is still the right question to ask of a module:
// which primitives are folded here.
const FOLDED = `import {Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";
import {View, Text} from '@hozo/core';
function _createMdxContent(props) {
  const _components = { h1: "h1", ...props.components };
  return _jsxs(_Fragment, {
    children: [_jsx(_components.h1, { children: "A catalogue page" }), "\n", _jsx(View, {
      className: "p-4",
      children: _jsx(Text, { className: "text-xl", children: "inline in MDX" })
    })]
  });
}
`

test('names the primitives an MDX plugin folded to calls before Hozo saw them', () => {
  assert.deepEqual(foldedPrimitiveCalls(FOLDED, compiler.sources), ['Text', 'View'])
})

test('the development runtime spells it differently and counts the same', () => {
  // A Vite dev server emits `jsxDEV`, not `jsx` -- which is what it
  // actually produced the first time this ran against one. A check that
  // knew only the production spelling would be right in a build and blind
  // in the place people work.
  const dev = FOLDED.replaceAll('_jsx(', '_jsxDEV(').replaceAll('_jsxs(', '_jsxDEV(')
  assert.deepEqual(foldedPrimitiveCalls(dev, compiler.sources), ['Text', 'View'])
})

test('the name at the call site is the one that is reported', () => {
  const aliased = `import { View as Box } from '@hozo/core'\nconst x = _jsx(Box, { className: "p-4" })\n`
  assert.deepEqual(foldedPrimitiveCalls(aliased, compiler.sources), ['Box'])
})

test('a primitive-shaped name from a module the project does not trust is left alone', () => {
  // The same rule the compiler applies per tag. `@expo/ui` exports a
  // `Button` that shares nothing with Hozo's but its spelling, and a
  // folded one of those is the correct outcome rather than a loss.
  const expo = `import { Button } from '@expo/ui'\nconst x = _jsx(Button, { label: "Save" })\n`
  assert.deepEqual(foldedPrimitiveCalls(expo, compiler.sources), [])
})

test('JSX that reached Hozo as JSX is not folded', () => {
  const jsx = `import { View } from '@hozo/core'\nexport const P = () => <View className="p-4" />\n`
  assert.deepEqual(foldedPrimitiveCalls(jsx, compiler.sources), [])
})

test('a member expression is not a bound name', () => {
  // `_jsx(_components.h1, …)` is every heading in a folded MDX document,
  // and none of them is a Hozo primitive.
  assert.deepEqual(
    foldedPrimitiveCalls(
      `import { View } from '@hozo/core'\nconst x = _jsx(_components.h1, {})\n`,
      compiler.sources,
    ),
    [],
  )
})

test('compileWidget emits standalone SwiftUI and Jetpack Glance code and typechecks on macOS (#2529)', () => {
  const source = `import { View, Heading, Text, Link, Separator, Image, Progress } from '@hozo/core'

interface Leg {
  id: string
  code: string
  gate: string
}

interface FlightProps {
  flight: string
  destination: string
  delayed: boolean
  progress: number
  note?: string
  legs: Leg[]
}

export function FlightStatusWidget({ flight, destination, delayed, progress, note, legs }: FlightProps) {
  const badge = delayed ? 'Delayed' : 'On Time'
  return (
    <View className="flex-col gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Image src="sf:airplane" className="w-4 h-4 object-contain" accessibilityLabel="Flight" />
          <Heading level={3} className="text-base font-bold text-slate-900 dark:text-slate-50">
            {flight}
          </Heading>
        </View>
        <Text className={delayed ? 'text-xs font-semibold text-red-600' : 'text-xs font-semibold text-emerald-600'}>
          {badge}
        </Text>
      </View>
      <Text className="text-sm text-slate-600 dark:text-slate-300">{\`To \${destination}\`}</Text>
      <Progress value={progress} max={100} className="w-full" />
      {note && <Text className="text-xs text-amber-600">{note}</Text>}
      <Separator />
      <View className="flex-col gap-1">
        {legs.map((leg) => (
          <View key={leg.id} className="flex-row justify-between">
            <Text className="text-xs font-medium text-slate-700 dark:text-slate-200">{leg.code}</Text>
            <Text className="text-xs text-slate-500">{\`Gate \${leg.gate}\`}</Text>
          </View>
        ))}
      </View>
      <Link href="hozo://flight/details" className="text-xs font-semibold text-blue-600">
        Open boarding pass
      </Link>
    </View>
  )
}
`
  const [swift] = compileWidget(source, { target: 'swiftui' })
  assert.ok(swift)
  assert.deepEqual(swift.diagnostics, [])
  assert.equal(swift.componentName, 'FlightStatusWidget')
  assert.equal(swift.dataTypeName, 'FlightData')
  assert.equal(swift.propCount, 6)
  assert.match(swift.code, /import SwiftUI/)
  assert.match(swift.code, /public struct FlightStatusWidget: View/)
  assert.match(swift.code, /@Environment\(\\\.colorScheme\) private var colorScheme/)
  assert.match(swift.code, /\.accessibilityAddTraits\(\.isHeader\)/)
  assert.match(swift.code, /ForEach\(data\.legs, id: \\\.id\)/)

  // On macOS (including CI `platform-compat (macos-latest)`), prove the generated
  // SwiftUI source (both view-only and WidgetKit host scaffold) type-checks
  // against Apple's real SwiftUI + WidgetKit SDKs via `swiftc`.
  const [swiftScaffold] = compileWidget(source, { target: 'swiftui', scaffold: true })
  assert.ok(swiftScaffold)
  assert.deepEqual(swiftScaffold.diagnostics, [])
  assert.match(swiftScaffold.code, /#if canImport\(WidgetKit\)/)
  assert.match(swiftScaffold.code, /public struct FlightStatusWidgetEntry: TimelineEntry/)
  assert.match(swiftScaffold.code, /public struct FlightStatusWidgetProvider: TimelineProvider/)
  assert.match(swiftScaffold.code, /public struct FlightStatusWidgetHost: Widget/)

  if (process.platform === 'darwin') {
    const dir = mkdtempSync(path.join(tmpdir(), 'hozo-swiftui-check-'))
    try {
      const swiftFile = path.join(dir, 'FlightStatusWidget.swift')
      writeFileSync(swiftFile, swift.code, 'utf8')
      execFileSync('xcrun', ['swiftc', '-typecheck', '-parse-as-library', swiftFile], {
        encoding: 'utf8',
      })
      const scaffoldFile = path.join(dir, 'FlightStatusWidgetScaffold.swift')
      writeFileSync(scaffoldFile, swiftScaffold.code, 'utf8')
      execFileSync('xcrun', ['swiftc', '-typecheck', '-parse-as-library', scaffoldFile], {
        encoding: 'utf8',
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }

  const glanceSource = `import { View, Text, Link } from '@hozo/core'

interface StatusProps {
  title: string
  delayed: boolean
  note?: string
}

export function StatusWidget({ title, delayed, note }: StatusProps) {
  return (
    <View className="flex-col gap-2 p-4 rounded-xl bg-white dark:bg-slate-900">
      <Text className="text-base font-bold text-slate-900 dark:text-slate-50">{title}</Text>
      <Text className={delayed ? 'text-xs font-medium text-red-600' : 'text-xs font-medium text-emerald-600'}>
        {delayed ? 'Delayed' : 'On Time'}
      </Text>
      {note && <Text className="text-xs text-slate-600">{note}</Text>}
      <Link href="hozo://status" className="text-xs font-bold text-blue-600">
        Details
      </Link>
    </View>
  )
}
`
  const [glance] = compileWidget(glanceSource, {
    target: 'glance',
    packageName: 'dev.hozo.widgets',
    scaffold: true,
  })
  assert.ok(glance)
  assert.deepEqual(glance.diagnostics, [])
  assert.match(glance.code, /package dev\.hozo\.widgets/)
  assert.match(glance.code, /data class StatusData\(/)
  assert.match(glance.code, /DayNightColorProvider\(/)
  assert.match(glance.code, /actionStartActivity\(/)
  assert.match(glance.code, /class StatusAppWidget : GlanceAppWidget\(\)/)
  assert.match(glance.code, /class StatusWidgetReceiver : GlanceAppWidgetReceiver\(\)/)

  // Project `@theme` paired light/dark semantic tokens flow through `createCompiler(theme).compileWidget`.
  const themedCompiler = createCompiler({
    colors: [
      {
        token: 'hozo-surface',
        oklch: 'oklch(1 0 0)',
        hex: '#ffffff',
        dark: { oklch: 'oklch(0.18 0 0)', hex: '#0f172a' },
      },
      {
        token: 'hozo-ink',
        oklch: 'oklch(0.2 0 0)',
        hex: '#0f172a',
        dark: { oklch: 'oklch(0.96 0 0)', hex: '#f8fafc' },
      },
    ],
  })
  const themedSource = `import { View, Text } from '@hozo/core'
export function BrandWidget({ label }: { label: string }) {
  return (
    <View className="p-4 rounded-xl bg-hozo-surface">
      <Text className="text-sm font-bold text-hozo-ink">{label}</Text>
    </View>
  )
}
`
  const [themedSwift] = themedCompiler.compileWidget(themedSource, { target: 'swiftui' })
  assert.ok(themedSwift)
  assert.deepEqual(themedSwift.diagnostics, [])
  assert.match(themedSwift.code, /@Environment\(\\\.colorScheme\) private var colorScheme/)
  assert.match(themedSwift.code, /colorScheme == \.dark/)

  const [themedGlance] = themedCompiler.compileWidget(themedSource, {
    target: 'glance',
    packageName: 'dev.hozo.brand',
  })
  assert.ok(themedGlance)
  assert.deepEqual(themedGlance.diagnostics, [])
  assert.match(
    themedGlance.code,
    /DayNightColorProvider\(day = Color\(0xFFFFFFFF\), night = Color\(0xFF0F172A\)\)/,
  )
  assert.match(
    themedGlance.code,
    /DayNightColorProvider\(day = Color\(0xFF0F172A\), night = Color\(0xFFF8FAFC\)\)/,
  )
})
