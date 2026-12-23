import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compile, compileExpoUi, compileNative } from '@hozo/compiler'
import esbuild from 'esbuild'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { createNotesStore } from '../src/store.ts'
import { transformForExpoUi } from '../src/transform.ts'

const require = createRequire(import.meta.url)
const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const samplePath = path.join(exampleRoot, 'src', 'sample-screen.tsx')
const sampleSource = readFileSync(samplePath, 'utf8')
const contractsDir = path.join(exampleRoot, 'src', 'contracts')
const tscBin = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')

function runTscOnSnippet(files) {
  const dir = mkdtempSync(path.join(exampleRoot, '.tsc-check-'))
  try {
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(path.join(dir, name), content, 'utf8')
    }
    writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          allowImportingTsExtensions: true,
          paths: {
            'react-native': [path.join(contractsDir, 'react-native.ts')],
            '@expo/ui/swift-ui': [path.join(contractsDir, 'swift-ui.ts')],
            '@expo/ui/swift-ui/modifiers': [path.join(contractsDir, 'swift-ui-modifiers.ts')],
            '@expo/ui/jetpack-compose': [path.join(contractsDir, 'jetpack-compose.ts')],
            '@expo/ui/jetpack-compose/modifiers': [
              path.join(contractsDir, 'jetpack-compose-modifiers.ts'),
            ],
          },
        },
        files: Object.keys(files),
      }),
      'utf8',
    )
    try {
      execFileSync(process.execPath, [tscBin, '--project', dir], { encoding: 'utf8' })
      return { ok: true, output: '' }
    } catch (error) {
      return { ok: false, output: String(error.stdout ?? error.stderr ?? error.message) }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function rewriteRelativeImportsForTemp(code) {
  return code
    .replaceAll(
      "'./foreign-badge.tsx'",
      JSON.stringify(path.join(exampleRoot, 'src', 'foreign-badge.tsx')),
    )
    .replaceAll("'./store.ts'", JSON.stringify(path.join(exampleRoot, 'src', 'store.ts')))
}

test('compiles sample-screen.tsx across Web, React Native, SwiftUI, and Jetpack Compose with single-Host coalescing', () => {
  const web = compile(sampleSource)
  const rn = compileNative(sampleSource)
  const swift = transformForExpoUi(sampleSource, { target: 'swift-ui' })
  const compose = transformForExpoUi(sampleSource, { target: 'jetpack-compose' })

  assert.equal(web.length, 1, 'expected Web root')
  assert.equal(rn.length, 1, 'expected React Native root')
  assert.equal(swift.components.length, 1, 'expected SwiftUI root')
  assert.equal(compose.components.length, 1, 'expected Compose root')

  // Single-<Host> coalescing + foreign RN sibling bridged through <RNHostView>
  assert.equal(swift.hostCount, 1)
  assert.equal(swift.rnHostViewCount, 1)
  assert.equal(compose.hostCount, 1)
  assert.equal(compose.rnHostViewCount, 1)

  // SwiftUI has zero errors and zero warnings on this screen
  assert.deepEqual(swift.diagnostics, [], JSON.stringify(swift.diagnostics))

  // Compose has zero errors, plus 1 explicit a11y warning because Compose semantics() lacks heading()
  const composeErrors = compose.diagnostics.filter((d) => d.severity === 'error')
  const composeA11yWarnings = compose.diagnostics.filter(
    (d) => d.code === 'A11Y_NAME_NOT_FORWARDED',
  )
  assert.deepEqual(composeErrors, [], JSON.stringify(composeErrors))
  assert.equal(composeA11yWarnings.length, 1)
  assert.match(composeA11yWarnings[0].message, /heading/)

  // Verify import rewriting and emitted native host symbols
  assert.doesNotMatch(swift.code, /from ['"]@hozo\/core['"]/)
  assert.match(swift.code, /from '@expo\/ui\/swift-ui'/)
  assert.match(swift.code, /from '@expo\/ui\/swift-ui\/modifiers'/)
  assert.match(swift.code, /import \{ useColorScheme \} from 'react-native'/)
  assert.match(swift.code, /<Host style=\{\{ flex: 1 \}\}><ScrollView/)
  assert.match(swift.code, /<RNHostView matchContents><ForeignSyncBadge/)
  assert.match(swift.code, /import \{ useRef \} from 'react'/)
  assert.match(swift.code, /useNativeState\(''\)/)
  assert.match(swift.code, /__hozoTextState0\.set\(draftTitle\)/)
  assert.match(swift.code, /accessibilityAddTraits\(\['isHeader'\]\)/)

  assert.doesNotMatch(compose.code, /from ['"]@hozo\/core['"]/)
  assert.match(compose.code, /from '@expo\/ui\/jetpack-compose'/)
  assert.match(compose.code, /from '@expo\/ui\/jetpack-compose\/modifiers'/)
  assert.match(compose.code, /import \{ useColorScheme \} from 'react-native'/)
  assert.match(compose.code, /<Host style=\{\{ flex: 1 \}\}><Column/)
  assert.match(compose.code, /verticalScroll\(\)/)
  assert.match(compose.code, /<RNHostView matchContents><ForeignSyncBadge/)
  assert.match(compose.code, /<BasicTextField\.Placeholder>/)
})

test('transformed SwiftUI and Jetpack Compose TSX type-check strictly against @expo/ui@58.2.0 contracts', () => {
  const swift = transformForExpoUi(sampleSource, { target: 'swift-ui' })
  const compose = transformForExpoUi(sampleSource, { target: 'jetpack-compose' })

  const swiftCheck = runTscOnSnippet({
    'swift-screen.tsx': rewriteRelativeImportsForTemp(swift.code),
  })
  assert.equal(swiftCheck.ok, true, `tsc rejected SwiftUI output:\n${swiftCheck.output}`)

  const composeCheck = runTscOnSnippet({
    'compose-screen.tsx': rewriteRelativeImportsForTemp(compose.code),
  })
  assert.equal(composeCheck.ok, true, `tsc rejected Compose output:\n${composeCheck.output}`)

  // Negative controls: prove contracts reject invalid modifiers/props on both targets.
  const badSwift = runTscOnSnippet({
    'bad-swift.tsx': `
import { Host, VStack, Button } from '@expo/ui/swift-ui'
import { frame } from '@expo/ui/swift-ui/modifiers'
export function BadSwift() {
  return (
    <Host>
      <VStack modifiers={[frame({ width: 100, maxWidth: Infinity })]}>
        <Button onClick={() => {}} disabled={true}>plain string not allowed</Button>
      </VStack>
    </Host>
  )
}
`,
  })
  assert.equal(badSwift.ok, false, 'SwiftUI negative control must fail tsc')

  const badCompose = runTscOnSnippet({
    'bad-compose.tsx': `
import { Host, Column, Text } from '@expo/ui/jetpack-compose'
import { padding, semantics } from '@expo/ui/jetpack-compose/modifiers'
export function BadCompose() {
  return (
    <Host>
      <Column modifiers={[padding({ all: 16 }), semantics({ heading: true })]}>
        <Text fontSize={18}>bad</Text>
      </Column>
    </Host>
  )
}
`,
  })
  assert.equal(badCompose.ok, false, 'Compose negative control must fail tsc')
})

async function bundleAndLoad(transformedCode, target) {
  const tempDir = mkdtempSync(path.join(exampleRoot, `.runtime-${target}-`))
  const entryFile = path.join(tempDir, 'screen.tsx')
  const outFile = path.join(tempDir, 'screen.mjs')
  writeFileSync(entryFile, rewriteRelativeImportsForTemp(transformedCode), 'utf8')

  const aliasMap = new Map([
    ['react-native', pathToFileURL(path.join(contractsDir, 'react-native.ts')).href],
    ['@expo/ui/swift-ui', pathToFileURL(path.join(contractsDir, 'swift-ui.ts')).href],
    [
      '@expo/ui/swift-ui/modifiers',
      pathToFileURL(path.join(contractsDir, 'swift-ui-modifiers.ts')).href,
    ],
    ['@expo/ui/jetpack-compose', pathToFileURL(path.join(contractsDir, 'jetpack-compose.ts')).href],
    [
      '@expo/ui/jetpack-compose/modifiers',
      pathToFileURL(path.join(contractsDir, 'jetpack-compose-modifiers.ts')).href,
    ],
  ])

  await esbuild.build({
    entryPoints: [entryFile],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    packages: 'external',
    plugins: [
      {
        name: 'alias-expo-ui-contracts',
        setup(build) {
          build.onResolve(
            {
              filter: /^(react-native|@expo\/ui\/(swift-ui|jetpack-compose)(\/modifiers)?)$/,
            },
            (args) => ({
              path: aliasMap.get(args.path),
              external: true,
            }),
          )
        },
      },
    ],
  })

  const mod = await import(pathToFileURL(outFile).href)
  const rnContract = await import(pathToFileURL(path.join(contractsDir, 'react-native.ts')).href)
  return {
    mod,
    rnContract,
    cleanup: () => rmSync(tempDir, { recursive: true, force: true }),
  }
}

test('compiled SwiftUI output executes live with Redux-style external store, RNHostView, and dark mode', async () => {
  const swift = transformForExpoUi(sampleSource, { target: 'swift-ui' })
  const { mod, rnContract, cleanup } = await bundleAndLoad(swift.code, 'swift-ui')
  try {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    rnContract.__resetMockColorScheme()

    const store = createNotesStore()
    let saveCalls = 0
    let renderer
    act(() => {
      renderer = TestRenderer.create(
        React.createElement(mod.FieldNotesExpoScreen, {
          store,
          subtitle: 'Measured against @expo/ui@58.2.0',
          onSave: () => {
            saveCalls += 1
          },
        }),
      )
    })

    // Single coalesced <Host> + 1 <RNHostView> hosting ForeignSyncBadge
    assert.equal(renderer.root.findAllByType('expo-swift-host').length, 1)
    assert.equal(renderer.root.findAllByType('expo-swift-rn-host-view').length, 1)
    const badgeBefore = renderer.root.findByType('rn-foreign-sync-badge')
    assert.equal(badgeBefore.props.savedCount, 0)
    assert.equal(badgeBefore.props.status, 'Unsynced draft')

    // Native TextField carries ObservableState initialized from defaultValue
    const field = renderer.root.findByType('expo-swift-text-field')
    assert.equal(field.props.text.value, 'Tokyo Field Notes')
    act(() => {
      field.props.onTextChange('Kyoto Field Notes')
    })
    assert.equal(store.getState().draftTitle, 'Kyoto Field Notes')

    // Pressing native SwiftUI Button dispatches into Redux-style store and updates BOTH SwiftUI Text and foreign RN badge
    const button = renderer.root.findByType('expo-swift-button')
    act(() => {
      button.props.onPress()
    })
    assert.equal(saveCalls, 1)
    assert.equal(store.getState().savedCount, 1)
    assert.equal(renderer.root.findByType('rn-foreign-sync-badge').props.savedCount, 1)
    assert.equal(
      renderer.root.findByType('rn-foreign-sync-badge').props.status,
      'Synced revision #1',
    )

    // Dark mode switch updates SwiftUI modifiers reactively
    rnContract.__setMockColorScheme('dark')
    act(() => {
      store.dispatch({ type: 'SAVE_START' })
    })
    const scroll = renderer.root.findByType('expo-swift-scroll-view')
    assert.ok(
      scroll.props.modifiers.some((m) => m.$type === 'background' && m.style === '#020618'),
      'expected dark:bg-slate-950 modifier on ScrollView',
    )
    const darkButton = renderer.root.findByType('expo-swift-button')
    assert.ok(
      darkButton.props.modifiers.some((m) => m.$type === 'disabled' && m.disabled === true),
      'expected disabled(true) modifier when Redux busy=true',
    )
    assert.ok(
      darkButton.props.modifiers.some((m) => m.$type === 'opacity' && m.value === 0.5),
      'expected disabled:opacity-50 modifier when Redux busy=true',
    )

    act(() => {
      renderer.unmount()
    })
  } finally {
    cleanup()
  }
})

test('compiled Jetpack Compose output executes live with Redux-style external store, RNHostView, and dark mode', async () => {
  const compose = transformForExpoUi(sampleSource, { target: 'jetpack-compose' })
  const { mod, rnContract, cleanup } = await bundleAndLoad(compose.code, 'jetpack-compose')
  try {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    rnContract.__resetMockColorScheme()

    const store = createNotesStore()
    let renderer
    act(() => {
      renderer = TestRenderer.create(
        React.createElement(mod.FieldNotesExpoScreen, {
          store,
          subtitle: 'Measured against @expo/ui@58.2.0',
        }),
      )
    })

    // Single coalesced <Host> + 1 <RNHostView>
    assert.equal(renderer.root.findAllByType('expo-compose-host').length, 1)
    assert.equal(renderer.root.findAllByType('expo-compose-rn-host-view').length, 1)

    // BasicTextField receives ObservableState + onValueChange
    const field = renderer.root.findByType('expo-compose-basic-text-field')
    assert.equal(field.props.value.value, 'Tokyo Field Notes')
    act(() => {
      field.props.onValueChange('Osaka Field Notes')
    })
    assert.equal(store.getState().draftTitle, 'Osaka Field Notes')

    // Compose Button uses onClick + enabled
    const button = renderer.root.findByType('expo-compose-button')
    assert.equal(button.props.enabled, true)
    assert.equal(button.props.colors.containerColor, '#155dfc')
    act(() => {
      button.props.onClick()
    })
    assert.equal(store.getState().savedCount, 1)
    assert.equal(renderer.root.findByType('rn-foreign-sync-badge').props.savedCount, 1)

    // Switch to dark + busy=true
    rnContract.__setMockColorScheme('dark')
    act(() => {
      store.dispatch({ type: 'SAVE_START' })
    })
    const darkButton = renderer.root.findByType('expo-compose-button')
    assert.equal(darkButton.props.enabled, false)
    assert.equal(darkButton.props.colors.containerColor, '#2b7fff')
    assert.ok(
      darkButton.props.modifiers.some((m) => m.$type === 'alpha' && m.alpha === 0.5),
      'expected alpha(0.5) modifier when Redux busy=true',
    )

    act(() => {
      renderer.unmount()
    })
  } finally {
    cleanup()
  }
})

test('refuses unsupported @expo/ui@58.2.0 features explicitly across both targets', () => {
  const source = `
import { View, Image, TextInput, ScrollView } from '@hozo/core'
export function Gaps({ value }: { value: string }) {
  return (
    <ScrollView showsVerticalScrollIndicator={false} className="m-4 absolute top-2 grid grid-cols-2 hover:bg-red-500">
      <Image src="https://example.com/a.png" alt="Cover" className="w-1/2 aspect-video object-cover" />
      <TextInput value={value} accessibilityLabel="Email" />
    </ScrollView>
  )
}
`
  const [swift] = compileExpoUi(source, { target: 'swift-ui' })
  const [compose] = compileExpoUi(source, { target: 'jetpack-compose' })

  assert.ok(swift && compose)
  const swiftErrors = swift.diagnostics.filter((d) => d.severity === 'error')
  const composeErrors = compose.diagnostics.filter((d) => d.severity === 'error')
  assert.ok(swiftErrors.length >= 7, `expected >= 7 SwiftUI refusals, got ${swiftErrors.length}`)
  assert.ok(
    composeErrors.length >= 6,
    `expected >= 6 Compose refusals, got ${composeErrors.length}`,
  )
  assert.ok(swiftErrors.some((d) => d.message.includes('uiImage')))
  assert.ok(swiftErrors.some((d) => d.message.includes('useNativeState')))
  assert.ok(composeErrors.some((d) => d.message.includes('showsVerticalScrollIndicator')))
  assert.ok(composeErrors.some((d) => d.message.includes('useNativeState')))
})
