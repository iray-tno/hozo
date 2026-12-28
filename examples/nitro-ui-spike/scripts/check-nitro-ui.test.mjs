import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compile, compileNative, compileNitroUi } from '@hozo/compiler'
import hozoNitroUiPlugin, { transformForNitroUi } from '@hozo/nitro-ui'
import esbuild from 'esbuild'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'

const require = createRequire(import.meta.url)
const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const samplePath = path.join(exampleRoot, 'src', 'sample-screen.tsx')
const sampleSource = readFileSync(samplePath, 'utf8')
const contractPath = path.join(exampleRoot, 'src', 'nitro-ui-contract.ts')
// The contract types the proposed accessibility API, so the spike emits it.
const proposed = { accessibility: 'proposed' }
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
            'nitro-ui-renderer': [contractPath],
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

test('compiles sample-screen.tsx across Web, React Native, and NitroUI Rolldown plugin', () => {
  const web = compile(sampleSource)
  const rn = compileNative(sampleSource)
  const plugin = hozoNitroUiPlugin(
    { root: exampleRoot, platform: 'ios', mode: 'production' },
    proposed,
  )
  const pluginResult = plugin.transform(sampleSource, samplePath)
  const nitro = transformForNitroUi(sampleSource, proposed)

  assert.equal(web.length, 1, 'expected Web root')
  assert.equal(rn.length, 1, 'expected React Native root')
  assert.equal(nitro.components.length, 1, 'expected NitroUI root')
  assert.ok(pluginResult, 'Rolldown plugin should transform .tsx importing @hozo/core')
  assert.equal(pluginResult.code, nitro.code)

  // No diagnostics at all: every accessibility prop on the screen has a word in the
  // proposed upstream API.
  assert.deepEqual(nitro.diagnostics, [], JSON.stringify(nitro.diagnostics))
  assert.match(nitro.code, /role="heading"/)
  assert.match(nitro.code, /role="img" accessible aria-label=\{"Field note cover"\}/)
  assert.match(nitro.code, /aria-label=\{"Note title"\}/)
  assert.match(nitro.code, /role="button" accessible aria-label=\{"Save note"\}/)
  assert.match(nitro.code, /aria-disabled=\{busy\}/)

  // Verify NitroUI import rewriting and 3-channel output
  assert.doesNotMatch(nitro.code, /from ['"]@hozo\/core['"]/)
  assert.match(nitro.code, /from 'nitro-ui-renderer'/)
  assert.match(nitro.code, /import \{ useMemo \} from 'react'/)
  assert.match(nitro.code, /useColorScheme\(\)/)
  assert.match(nitro.code, /useSafeAreaInsets\(\)/)
  assert.match(nitro.code, /new TapGestureRecognizer\(\)/)
})

test('transformed NitroUI TSX type-checks cleanly against nitro-ui-renderer@0.8.0 contract types', () => {
  const nitro = transformForNitroUi(sampleSource, proposed)
  const good = runTscOnSnippet({ 'screen.tsx': nitro.code })
  assert.equal(good.ok, true, `tsc rejected compiled NitroUI output:\n${good.output}`)

  // Negative control: ensure contract types reject invalid React Native style keys.
  const bad = runTscOnSnippet({
    'bad.tsx': `
import { View, Text } from 'nitro-ui-renderer'
export function Bad() {
  return (
    <View layout={{ borderTopWidth: 2 }} style={{ backgroundColor: '#fff', fontSize: 16 }}>
      <Text accessibilityLabel="nope">hi</Text>
    </View>
  )
}
`,
  })
  assert.equal(bad.ok, false, 'negative control must fail tsc against nitro-ui-renderer@0.8.0')
  assert.match(bad.output, /borderTopWidth|backgroundColor|accessibilityLabel/)
  const url = runTscOnSnippet({
    'url.tsx':
      "import { Image } from 'nitro-ui-renderer'\nexport const bad = <Image image='https://example.com/a.png' />",
  })
  assert.equal(url.ok, false, 'NitroUI cannot load a URL string as an image')
  assert.match(url.output, /loadImage/)
})

test('compiled NitroUI output executes on mock host runtime with live dark mode, safe area, and tap gestures', async () => {
  const nitro = transformForNitroUi(sampleSource, proposed)
  const tempDir = mkdtempSync(path.join(exampleRoot, '.runtime-'))
  try {
    const entryFile = path.join(tempDir, 'screen.tsx')
    const outFile = path.join(tempDir, 'screen.mjs')
    writeFileSync(entryFile, nitro.code, 'utf8')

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
          name: 'alias-nitro-contract',
          setup(build) {
            build.onResolve({ filter: /^nitro-ui-renderer$/ }, () => ({
              path: pathToFileURL(contractPath).href,
              external: true,
            }))
          },
        },
      ],
    })

    const contract = await import(pathToFileURL(contractPath).href)
    const { FieldNotesScreen } = await import(pathToFileURL(outFile).href)
    globalThis.IS_REACT_ACT_ENVIRONMENT = true

    contract.__resetMockState()
    contract.__setMockColorScheme('light')
    contract.__setMockSafeAreaInsets({ top: 47, right: 0, bottom: 34, left: 0 })

    const heroImage = { loadImage: async () => ({}) }
    let savedCount = 0
    let lastChangedText = ''

    let renderer
    act(() => {
      renderer = TestRenderer.create(
        React.createElement(FieldNotesScreen, {
          title: 'Tokyo Field Notes',
          subtitle: 'Measured directly against nitro-ui-renderer@0.8.0',
          heroImage,
          busy: false,
          onTitleChange: (next) => {
            lastChangedText = next
          },
          onSave: (...args) => {
            assert.deepEqual(args, [], 'native gesture arguments must stay inside the adapter')
            savedCount += 1
          },
        }),
      )
    })

    const root = renderer.root
    const scrollView = root.findByType('nitro-scroll-view')
    assert.equal(scrollView.props.showsVerticalScrollIndicator, false)
    assert.equal(scrollView.props.layout.flex, 1)
    assert.equal(scrollView.props.style.background, 0xf8fafcff) // bg-slate-50 packed 0xRRGGBBAA

    const views = root.findAllByType('nitro-view')
    // Safe-area inset container
    const safeAreaView = views.find((v) => v.props.layout?.paddingTop === 47)
    assert.ok(safeAreaView, 'expected paddingTop driven by useSafeAreaInsets().top (47)')
    assert.equal(safeAreaView.props.layout.marginLeft, 'auto')
    assert.equal(safeAreaView.props.layout.marginRight, 'auto')
    assert.equal(safeAreaView.props.layout.width, '100%')

    // Gradient + maskedCorners + native boxShadow card
    const gradientCard = views.find((v) => v.props.style?.background?.type === 'linear-gradient')
    assert.ok(gradientCard, 'expected native LinearGradientBackground on hero card')
    assert.deepEqual(gradientCard.props.style.background.colors, [0x155dfcff, 0x00bc7dff])
    assert.deepEqual(gradientCard.props.style.maskedCorners, ['topLeft', 'topRight'])
    assert.equal(gradientCard.props.style.cornerRadius, 16)
    assert.ok(Array.isArray(gradientCard.props.style.boxShadow))
    assert.ok(gradientCard.props.style.boxShadow.length >= 1)

    // Flat transforms dot
    const dot = views.find((v) => v.props.style?.rotate === 3)
    assert.ok(dot, 'expected flat transform dot')
    assert.equal(dot.props.style.translateX, 8)
    assert.equal(dot.props.style.scale, 1.05)

    // Image resizeMode
    const image = root.findByType('nitro-image')
    assert.equal(image.props.image, heroImage)
    assert.equal(image.props.resizeMode, 'cover')
    assert.ok(Math.abs(image.props.layout.aspectRatio - 16 / 9) < 1e-3)

    // Text top-level props channel
    const texts = root.findAllByType('nitro-text')
    const heading = texts.find((t) => t.props.children === 'Tokyo Field Notes')
    assert.ok(heading)
    assert.equal(heading.props.color, 0xffffffff)
    assert.equal(heading.props.fontSize, 20)
    assert.equal(heading.props.fontWeight, 'bold')

    // TextInput callback adaptation (`onTextChanged({ text })` -> `onChangeText(text)`)
    const input = root.findByType('nitro-text-input')
    assert.equal(input.props.placeholder, 'Note title')
    assert.equal(input.props.defaultValue, 'Tokyo Field Notes')
    input.props.onTextChanged({ text: 'Updated title' })
    assert.equal(lastChangedText, 'Updated title')

    // TapGestureRecognizer invocation
    const buttonView = views.find((v) => Array.isArray(v.props.gestureRecognizers))
    assert.ok(buttonView, 'expected TapGestureRecognizer wired on Button')
    assert.equal(buttonView.props.isUserInteractionEnabled, true)
    assert.equal(buttonView.props.style.background, 0x155dfcff)
    buttonView.props.gestureRecognizers[0].trigger(buttonView)
    assert.equal(savedCount, 1)

    // Switch color scheme to dark + busy=true and verify live rerender
    contract.__setMockColorScheme('dark')
    act(() => {
      renderer.update(
        React.createElement(FieldNotesScreen, {
          title: 'Tokyo Field Notes',
          subtitle: 'Measured directly against nitro-ui-renderer@0.8.0',
          heroImage,
          busy: true,
          onTitleChange: (next) => {
            lastChangedText = next
          },
          onSave: () => {
            savedCount += 1
          },
        }),
      )
    })

    const darkScroll = renderer.root.findByType('nitro-scroll-view')
    assert.equal(darkScroll.props.style.background, 0x020618ff) // dark:bg-slate-950
    const darkButton = renderer.root
      .findAllByType('nitro-view')
      .find((v) => Array.isArray(v.props.gestureRecognizers))
    assert.equal(darkButton.props.isUserInteractionEnabled, false)
    assert.equal(darkButton.props.style.opacity, 0.5)
    assert.equal(darkButton.props.style.background, 0x2b7fffff) // dark:bg-blue-500

    act(() => {
      renderer.unmount()
    })
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
})

test('refuses unsupported nitro-ui-renderer@0.8.0 utilities and controlled TextInput explicitly', () => {
  const source = `
import { View, Text, TextInput } from '@hozo/core'
export function Unsupported({ value }: { value: string }) {
  return (
    <View className="grid grid-cols-2 border-t-2 ps-4 hover:bg-red-500">
      <Text className="italic font-black tracking-wide underline">Hi</Text>
      <TextInput value={value} accessibilityLabel="Email" />
    </View>
  )
}
`
  const [component] = compileNitroUi(source)
  assert.ok(component)
  const webOnly = component.diagnostics.filter((d) => d.code === 'WEB_ONLY_PROPERTY_ON_NATIVE')
  const unwired = component.diagnostics.filter((d) => d.code === 'NOT_WIRED_ON_NATIVE')
  assert.ok(webOnly.length >= 7, `expected >= 7 explicit refusals, got ${webOnly.length}`)
  assert.ok(unwired.length >= 1, 'expected hover: variant refusal')
  assert.ok(
    webOnly.some((d) => d.message.includes('uncontrolled')),
    'expected explicit refusal for controlled TextInput value',
  )
})
