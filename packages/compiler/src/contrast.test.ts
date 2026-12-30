import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createCompiler,
  prepareBuiltinTailwindContext,
  type SurfaceContrastModule,
  type Theme,
} from './index.ts'

const code = 'LOW_CONTRAST_TEXT_ON_SURFACE'
const moduleSource = (jsx: string) =>
  `import { Text, View, Paragraph, Heading } from '@hozo/core'
const prefix = '💡'
export function C(props) { return ${jsx} }`

function outputs(jsx: string, prepared: boolean, theme?: Theme) {
  const source = moduleSource(jsx)
  const compiler = createCompiler(theme)
  if (!prepared)
    return { source, web: compiler.compile(source), native: compiler.compileNative(source) }
  const web = compiler.prepareWebModule(source)
  const native = compiler.prepareNativeModule(source)
  try {
    const context = prepareBuiltinTailwindContext([
      ...new Set([...web.candidates, ...native.candidates]),
    ])
    return { source, web: web.emit(context), native: native.emit(context).components }
  } finally {
    web.dispose()
    native.dispose()
  }
}

for (const prepared of [false, true]) {
  const route = prepared ? 'prepared' : 'ordinary'
  test(`${route}: a proven pair warns on both targets and retains the authored paint`, () => {
    const { source, web, native } = outputs(
      '<Text className="bg-white text-white">Read me</Text>',
      prepared,
    )
    for (const components of [web, native]) {
      const diagnostics = components
        .flatMap((component) => component.diagnostics)
        .filter((d) => d.code === code)
      assert.equal(diagnostics.length, 1)
      assert.equal(diagnostics[0]?.severity, 'warning')
      assert.match(diagnostics[0]!.message, /1\.000:1.*3:1/)
      assert.equal(source.slice(diagnostics[0]!.spanStart, diagnostics[0]!.spanEnd), 'Text')
    }
    assert.match(web[0]!.jsx, /<span/)
    assert.match(web[0]!.css, /background-color:.*#fff/)
    assert.match(web[0]!.css, /color:.*#fff/)
    assert.match(native[0]!.styles, /backgroundColor/)
    assert.match(native[0]!.styles, /#fff/)
  })

  test(`${route}: sibling margins preserve the ancestor contrast warning and child paint`, () => {
    for (const axis of ['x', 'y']) {
      const { web, native } = outputs(
        `<View className="bg-[#fff] space-${axis}-4"><Text className="text-[#fff]">Read me</Text><Text className="text-[#000]">OK</Text></View>`,
        prepared,
      )
      for (const components of [web, native]) {
        const warnings = components.flatMap((c) => c.diagnostics).filter((d) => d.code === code)
        assert.equal(warnings.length, 1)
        assert.match(warnings[0]!.message, /1\.000:1/)
      }
      assert.match(web[0]!.css, axis === 'x' ? /margin-inline-end: 16px/ : /margin-bottom: 16px/)
      assert.match(native[0]!.styles, axis === 'x' ? /marginInlineEnd: 16/ : /marginBottom: 16/)
      assert.match(web[0]!.css, /color: #000/)
      assert.match(native[0]!.styles, /color: '#000'/)
    }
  })

  test(`${route}: readable colours and the unsupported normal-text boundary stay quiet`, () => {
    for (const classes of ['bg-white text-black', 'bg-white text-[#777777] text-[16px]']) {
      const result = outputs(`<Text className="${classes}">Read me</Text>`, prepared)
      for (const components of [result.web, result.native]) {
        assert.ok(!components.some((c) => c.diagnostics.some((d) => d.code === code)), classes)
      }
    }
  })

  test(`${route}: unknown styling and conditional contexts are not contrast passes`, () => {
    const cases = [
      '<View className="bg-white space-y-4 opacity-50"><Text className="text-white">Read me</Text></View>',
      '<View className="bg-white space-y-4"><Text className="text-white hover:text-black">Read me</Text></View>',
      '<View className="bg-white space-y-4"><Wrapper><Text className="text-white">Read me</Text></Wrapper></View>',
      '<Text className="bg-white text-white" style={{ color: "black" }}>Read me</Text>',
      '<Text className="bg-white text-white" {...props}>Read me</Text>',
      '<Text className={props.className}>Read me</Text>',
      '<Text className="bg-white text-white my-rule">Read me</Text>',
      '<Text className="bg-white text-white hover:text-black">Read me</Text>',
      '<Text className="bg-white text-white text-black">Read me</Text>',
      '<Text className="bg-white text-white/50">Read me</Text>',
      '<Text className="bg-white text-[var(--ink)]">Read me</Text>',
      '<Text className="bg-white text-white opacity-0">Read me</Text>',
      '<Text className="bg-white text-white text-[0px]">Read me</Text>',
      '<Text className="bg-white text-white">{props.children}</Text>',
      '<Text className="bg-white text-white">🎉</Text>',
      '<View className="opacity-50"><Text className="bg-white text-white">Read me</Text></View>',
      '<View style={props.style}><Text className="bg-white text-white">Read me</Text></View>',
      '<View className="bg-white"><View className="bg-black/10"><Text className="text-white">Read me</Text></View></View>',
      '<Wrapper><Text className="bg-white text-white">Read me</Text></Wrapper>',
      '<div style={{ opacity: 0 }}><Text className="bg-white text-white">Read me</Text></div>',
      '<ui.Wrapper><Text className="bg-white text-white">Read me</Text></ui.Wrapper>',
    ]
    for (const jsx of cases) {
      const result = outputs(jsx, prepared)
      for (const components of [result.web, result.native]) {
        assert.ok(!components.some((c) => c.diagnostics.some((d) => d.code === code)), jsx)
      }
    }
  })

  test(`${route}: resolved project colours win over the built-in palette`, () => {
    const theme: Theme = { colors: [{ token: 'white', oklch: '#000000', hex: '#000000' }] }
    const result = outputs(
      '<Text className="bg-[#ffffff] text-white">Read me</Text>',
      prepared,
      theme,
    )
    for (const components of [result.web, result.native]) {
      assert.ok(!components.some((c) => c.diagnostics.some((d) => d.code === code)))
    }
  })

  test(`${route}: static ancestor backgrounds and paired dark-mode tokens are checked`, () => {
    const theme: Theme = {
      colors: [
        {
          token: 'hozo-surface',
          oklch: '#ffffff',
          hex: '#ffffff',
          dark: { oklch: '#0f172a', hex: '#0f172a' },
        },
        {
          token: 'hozo-text',
          oklch: '#0f172a',
          hex: '#0f172a',
          dark: { oklch: '#f8fafc', hex: '#f8fafc' },
        },
      ],
      webColors: [
        {
          token: 'hozo-surface',
          value: 'var(--color-hozo-surface)',
          dark: 'var(--color-hozo-surface--dark)',
        },
        {
          token: 'hozo-text',
          value: 'var(--color-hozo-text)',
          dark: 'var(--color-hozo-text--dark)',
        },
      ],
      webVariables: [
        { name: '--color-hozo-surface', value: '#ffffff' },
        { name: '--color-hozo-surface--dark', value: '#0f172a' },
        { name: '--color-hozo-text', value: '#0f172a' },
        { name: '--color-hozo-text--dark', value: '#f8fafc' },
      ],
    }

    // Hardcoded light ancestor + paired dark-aware text warns in dark mode on both targets.
    const broken = outputs(
      '<View className="bg-white p-4"><Heading level={1} className="text-hozo-text">Read me</Heading></View>',
      prepared,
      theme,
    )
    for (const components of [broken.web, broken.native]) {
      const diagnostics = components.flatMap((c) => c.diagnostics).filter((d) => d.code === code)
      assert.equal(diagnostics.length, 1)
      assert.match(diagnostics[0]!.message, /In dark mode/)
      assert.match(diagnostics[0]!.message, /bg-hozo-surface/)
    }

    // Direct static ancestor white-on-white warns on both targets.
    const direct = outputs(
      '<View className="bg-white"><Text className="text-white">Read me</Text></View>',
      prepared,
    )
    for (const components of [direct.web, direct.native]) {
      const diagnostics = components.flatMap((c) => c.diagnostics).filter((d) => d.code === code)
      assert.equal(diagnostics.length, 1)
      assert.match(diagnostics[0]!.message, /1\.000:1/)
    }

    // Light-only collision with a dark: override warns for light mode only.
    const lightOnly = outputs(
      '<Text className="bg-white text-white dark:text-black">Read me</Text>',
      prepared,
    )
    for (const components of [lightOnly.web, lightOnly.native]) {
      const diagnostics = components.flatMap((c) => c.diagnostics).filter((d) => d.code === code)
      assert.equal(diagnostics.length, 1)
      assert.match(diagnostics[0]!.message, /In light mode/)
    }

    // Paired surface or explicit dark:bg-* override passes both schemes cleanly.
    for (const jsx of [
      '<View className="bg-hozo-surface p-4"><Heading level={1} className="text-hozo-text">Read me</Heading></View>',
      '<View className="bg-white dark:bg-[#0f172a] p-4"><Heading level={1} className="text-hozo-text">Read me</Heading></View>',
    ]) {
      const ok = outputs(jsx, prepared, theme)
      for (const components of [ok.web, ok.native]) {
        assert.ok(!components.some((c) => c.diagnostics.some((d) => d.code === code)), jsx)
      }
    }
  })

  test(`${route}: manifest surfaceContrast catches cross-component dark-mode collisions`, () => {
    const theme: Theme = {
      colors: [
        {
          token: 'hozo-surface',
          oklch: '#ffffff',
          hex: '#ffffff',
          dark: { oklch: '#0f172a', hex: '#0f172a' },
        },
        {
          token: 'hozo-text',
          oklch: '#0f172a',
          hex: '#0f172a',
          dark: { oklch: '#f8fafc', hex: '#f8fafc' },
        },
      ],
      webColors: [
        {
          token: 'hozo-surface',
          value: 'var(--color-hozo-surface)',
          dark: 'var(--color-hozo-surface--dark)',
        },
        {
          token: 'hozo-text',
          value: 'var(--color-hozo-text)',
          dark: 'var(--color-hozo-text--dark)',
        },
      ],
      webVariables: [
        { name: '--color-hozo-surface', value: '#ffffff' },
        { name: '--color-hozo-surface--dark', value: '#0f172a' },
        { name: '--color-hozo-text', value: '#0f172a' },
        { name: '--color-hozo-text--dark', value: '#f8fafc' },
      ],
    }

    const manifests: SurfaceContrastModule[] = [
      {
        module: '@hozo/ui',
        components: [
          {
            name: 'Switch',
            backgroundProp: 'className',
            textToken: 'hozo-text',
            textOverrideProps: ['className'],
          },
          {
            name: 'Dialog',
            defaultBackground: 'hozo-surface',
            backgroundProp: 'className',
          },
          {
            name: 'Field',
            backgroundProp: 'className',
            textToken: 'hozo-text',
            textOverrideProps: ['className', 'labelClassName'],
            requiredProp: 'label',
          },
        ],
      },
    ]

    const run = (body: string) => {
      const source = `import { View } from '@hozo/core'\nimport { Dialog, Field, Switch } from '@hozo/ui'\nexport function C() { return ${body} }`
      const compiler = createCompiler(theme)
      compiler.setSurfaceContrast(manifests)
      if (!prepared) {
        return { web: compiler.compile(source), native: compiler.compileNative(source) }
      }
      const web = compiler.prepareWebModule(source)
      const native = compiler.prepareNativeModule(source)
      try {
        const context = prepareBuiltinTailwindContext([
          ...new Set([...web.candidates, ...native.candidates]),
        ])
        return { web: web.emit(context), native: native.emit(context).components }
      } finally {
        web.dispose()
        native.dispose()
      }
    }

    // Hardcoded light View wrapping Switch warns on both Web and Native.
    const switchHit = run(
      '<View className="min-h-screen bg-[#fcfbf8]"><Switch className="text-sm">In stock</Switch></View>',
    )
    for (const components of [switchHit.web, switchHit.native]) {
      const diags = components.flatMap((c) => c.diagnostics).filter((d) => d.code === code)
      assert.equal(diags.length, 1)
      assert.match(diags[0]!.message, /In dark mode, <Switch>'s text colour/)
    }

    // Dialog overridden to bg-white wrapping Field warns on both Web and Native.
    const fieldHit = run(
      '<View className="min-h-screen bg-[#fafafb]"><Dialog className="rounded-2xl bg-white p-6"><Field label="Confirm">{() => null}</Field></Dialog></View>',
    )
    for (const components of [fieldHit.web, fieldHit.native]) {
      const diags = components.flatMap((c) => c.diagnostics).filter((d) => d.code === code)
      assert.equal(diags.length, 1)
      assert.match(diags[0]!.message, /In dark mode, <Field>'s text colour/)
    }

    // Safe uses stay quiet: default paired Dialog surface, paired View surface, or explicit overrides.
    for (const safe of [
      '<View className="bg-white"><Dialog><Field label="Confirm">{() => null}</Field></Dialog></View>',
      '<View className="bg-hozo-surface"><Switch>In stock</Switch></View>',
      '<View className="bg-white"><Switch className="text-zinc-900">In stock</Switch></View>',
      '<View className="bg-white"><Switch disabled>In stock</Switch></View>',
    ]) {
      const res = run(safe)
      for (const components of [res.web, res.native]) {
        assert.ok(!components.some((c) => c.diagnostics.some((d) => d.code === code)), safe)
      }
    }
  })
}
