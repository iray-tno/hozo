// An element's attribute values run once each, in the order they were
// written, on both backends (#1879). The backends write attributes grouped by
// kind and copy some values into several attributes, so an element whose
// values would otherwise run out of order, or twice, evaluates them first in
// its plan. These tests execute the generated JSX; a string match cannot tell
// a value read from the plan from one evaluated again.
// biome-ignore-all lint/suspicious/noTemplateCurlyInString: Fixtures retain executable authored TSX interpolation.
import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { transformSync } from 'esbuild'
import { createCompiler } from './index.ts'

const compiler = createCompiler()

const backends = {
  web: (source: string) => compiler.compile(source),
  native: (source: string) => compiler.compileNative(source),
} as const

/** Runs the first component's JSX; each named call records itself. */
function run(jsx: string, styles: string, calls: string[], values: Record<string, unknown> = {}) {
  const call =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push(name)
      if (name in values) {
        const value = values[name]
        if (value instanceof Error) throw value
        return value
      }
      return args.length ? args[0] : name
    }
  const module = { exports: undefined as unknown }
  const code = transformSync(`const hozoStyles=${styles}; module.exports=(${jsx})`, {
    loader: 'tsx',
    jsxFactory: 'h',
  }).code
  runInNewContext(code, {
    module,
    h: (_type: unknown, props: unknown) => props ?? {},
    StyleSheet: { create: (value: unknown) => value },
    hozoClasses: () => ({}),
    hozoAuthoredStyle: (style: unknown) => style,
    hozoAuthoredEdges: (classes: unknown, authored: unknown) => [classes, authored],
    I18nManager: { isRTL: false, doLeftAndRightSwapInRTL: true },
    hozoDomStyle: (style: unknown) => style,
    hozoViewDomProps: (props: unknown) => props,
    hozoGapSpreadStyles: (props: object, _: unknown, spread: object) => ({ ...props, ...spread }),
    hozoEdgeSpreadStyles: () => (props: object, _: unknown, spread: object) => ({
      ...props,
      ...spread,
    }),
    hozoInteractive: () => ({}),
    hozoLooseText: (children: unknown) => children,
    hozoSpreadChildren: (props: object) => props,
    nativeDisabledProps: (props: unknown) => props,
    View: 'View',
    Text: 'Text',
    Pressable: 'Pressable',
    HozoView: 'HozoView',
    HozoPressable: 'HozoPressable',
    HozoLink: 'HozoLink',
    HozoChip: 'HozoChip',
    before: call('before'),
    after: call('after'),
    opaque: call('opaque'),
    cond: call('cond'),
    yes: () => {
      calls.push('yes')
      return true
    },
    no: () => {
      calls.push('no')
      return false
    },
    flag: true,
    nobody: null,
    user: { admin: true },
    cx: (...parts: unknown[]) => parts.filter(Boolean).join(' '),
    spread: () => {
      calls.push('spread')
      return {}
    },
    disabled: call('disabled'),
    label: call('label'),
    make: call('make'),
    id: call('id'),
    press: () => {
      calls.push('press')
      return () => {}
    },
    style: () => {
      calls.push('style')
      return {}
    },
  })
  return module.exports as Record<string, unknown>
}

const ORDERS: [string, string[]][] = [
  // The issue's case: the class list was written first and ran first.
  ['<View accessibilityLabel={before()} className={opaque()} />', ['before', 'opaque']],
  ["<View accessibilityLabel={before()} className={'p-4 ' + opaque()} />", ['before', 'opaque']],
  ["<View accessibilityLabel={before()} className={cond() ? 'p-4' : 'p-2'} />", ['before', 'cond']],
  ['<View {...spread()} className={opaque()} />', ['spread', 'opaque']],
  ['<View className={opaque()} accessibilityLabel={after()} />', ['opaque', 'after']],
  // Modeled props were written grouped by kind, not as authored.
  ['<View accessibilityLabel={label()} testID={id()} />', ['label', 'id']],
  ['<View testID={id()} accessibilityLabel={label()} />', ['id', 'label']],
  [
    '<Pressable onPress={press()} accessibilityLabel={label()} disabled={disabled()} />',
    ['press', 'label', 'disabled'],
  ],
  [
    '<View style={style()} accessibilityLabel={label()} className={opaque()} />',
    ['style', 'label', 'opaque'],
  ],
  // A secondary class list joins the element's plan, in its place.
  ['<Chip label={before()} removeClassName={opaque()} />', ['before', 'opaque']],
  [
    "<Chip label={before()} removeClassName={cond() ? `p-2 ${opaque()}` : 'p-2'} />",
    ['before', 'cond', 'opaque'],
  ],
  ["<Chip removeClassName={cond() && 'p-4'} className={opaque()} />", ['cond', 'opaque']],
  // A list with one branch the compiler reads and one it cannot (#3039). The
  // condition was written for the class it chose and again with the other part.
  ["<View className={cond() ? 'p-4' : opaque()} />", ['cond']],
  ["<View className={cond() ? opaque() : 'p-4'} />", ['cond', 'opaque']],
  ["<View className={cond() && 'p-4 my-card'} testID={id()} />", ['cond', 'id']],
  [
    "<View className={cx('p-1', cond() ? opaque() : 'p-4', after())} />",
    ['cond', 'opaque', 'after'],
  ],
  // The same inside a template, where even two known branches were two copies.
  ["<View className={`p-2 ${cond() ? 'p-4' : 'p-8'}`} />", ['cond']],
  [
    "<View className={`p-2 ${cond() ? opaque() : 'p-8'} ${after()}`} testID={id()} />",
    ['cond', 'opaque', 'after', 'id'],
  ],
  // A plain condition may be read twice, but a debug build stopped at the copy.
  ["<View className={flag ? 'p-4' : opaque()} testID={id()} />", ['id']],
  ["<View className={flag ? 'p-4 my-card' : 'p-2'} testID={id()} />", ['id']],
  // A condition in another's branch ran on Web when the branch was not taken.
  ["<View className={nobody ? `p-2 ${nobody.big ? 'p-4' : 'p-8'}` : 'p-2'} />", []],
  ["<View className={nobody && `p-2 ${cond() && 'p-4'}`} testID={id()} />", ['id']],
  // React Native writes the condition again where another class of the list
  // comes between two of its own.
  ["<View key={flag} className={cx('m-2', cond() && 'p-2 z-10', 'h-4')} />", ['cond']],
  // The compiled classes' conditions were written first, whatever stood
  // before them in the list.
  ["<View key={flag} className={cx(opaque(), cond() && 'p-4')} />", ['opaque', 'cond']],
  // A value before the list that runs no code does not stop its plan.
  ["<View key={flag} testID={flag} className={cond() ? opaque() : 'p-4'} />", ['cond', 'opaque']],
  ["<View accessibilityLabel={flag} testID={id()} className={cond() && 'p-4'} />", ['id', 'cond']],
  // Nothing can wrap these, so a list that would run a condition twice is
  // carried whole.
  ["<View className={cond() ? opaque() : 'p-4'}>{eval('0')}</View>", ['cond', 'opaque']],
  ["<View className={cond() && 'p-2 m-2'}>{eval('0')}</View>", ['cond']],
  ["<View className={nobody ? nobody.big ? 'p-4' : 'p-8' : 'p-2'}>{eval('0')}</View>", []],
  // A value holding an element: the plan evaluates it lowered.
  ['<View footer={make(<Text className="p-2">x</Text>)} testID={id()} />', ['make', 'id']],
  ['<Text accessibilityLabel={label(<Text />)} style={style()}>x</Text>', ['label', 'style']],
]

for (const [jsx, expected] of ORDERS)
  for (const [backend, compile] of Object.entries(backends))
    test(`${backend}: ${jsx} runs its values once each, as written`, () => {
      const source = `import { View, Text, Pressable, Chip, cx } from '@hozo/core'\nexport const A = () => ${jsx}\n`
      const output = compile(source)[0]!
      const calls: string[] = []
      const props = run(output.jsx, backend === 'native' ? output.styles : '{}', calls)
      // An owner's style callback reads the values already evaluated.
      for (const value of Object.values(props)) if (typeof value === 'function') value({})
      assert.deepEqual(calls, expected, output.jsx)
    })

test('a value that throws stops the values written after it, as the source would', () => {
  for (const [backend, compile] of Object.entries(backends)) {
    const source = `import { View } from '@hozo/core'\nexport const A = () => <View accessibilityLabel={before()} className={opaque()} testID={after()} />\n`
    const output = compile(source)[0]!
    const calls: string[] = []
    assert.throws(
      () =>
        run(output.jsx, backend === 'native' ? output.styles : '{}', calls, {
          before: new Error('stop'),
        }),
      /stop/,
    )
    assert.deepEqual(calls, ['before'], `${backend}: ${output.jsx}`)
  }
})

test('one value alone, read once wherever a backend writes it', () => {
  for (const [backend, compile] of Object.entries(backends)) {
    // `disabled` is Web's `aria-disabled` and `data-hozo-disabled`, and
    // Native's `disabled` and `accessibilityState`.
    const source = `import { Pressable } from '@hozo/core'\nexport const A = () => <Pressable disabled={disabled()} />\n`
    const output = compile(source)[0]!
    const calls: string[] = []
    run(output.jsx, backend === 'native' ? output.styles : '{}', calls, { disabled: true })
    assert.deepEqual(calls, ['disabled'], `${backend}: ${output.jsx}`)
  }
})

test('an element inside a planned value is lowered in the plan, as it was in place', () => {
  for (const [backend, compile] of Object.entries(backends)) {
    const { jsx } = compile(
      `import { View, Text } from '@hozo/core'\nexport const A = () => <View footer={make(<Text className="p-2">x</Text>)} testID={id()} />\n`,
    )[0]!
    assert.match(jsx, /__hozoClassPlan/, backend)
    assert.doesNotMatch(jsx, /className="p-2"/, `${backend}: ${jsx}`)
    const lowered =
      backend === 'web'
        ? '<span className="hozo-1">x</span>'
        : '<Text style={hozoStyles.hozo1}>x</Text>'
    assert.ok(jsx.includes(`(make(${lowered}))`), `${backend}: ${jsx}`)
  }
})

test('one plain value alone is left where it was written', () => {
  for (const compile of Object.values(backends)) {
    const output = compile(
      `import { View } from '@hozo/core'\nexport const A = () => <View accessibilityLabel={label()} />\n`,
    )[0]!
    assert.doesNotMatch(output.jsx, /__hozoClassPlan/)
  }
})

// Every modeled prop on every primitive, with a call as its value: the call
// is written once. A prop a backend copies into several attributes has to be
// in the parser's `WRITTEN_MORE_THAN_ONCE`, and this is what says so.
const PRIMITIVES =
  'ActivityIndicator Address Article Aside Avatar Badge Button Chip Code ColorPicker Combobox CommandPalette Description Details Dialog Emphasis Fieldset Figcaption Figure FlatList Footer Header Heading Image Legend Link List ListItem Listbox Main Mark Menu Meter Modal Nav NoBreak OtpInput Pagination Paragraph Preformatted Pressable Progress RefreshControl Ruby RubyText ScrollView Search Section Separator Skeleton Small Stepper Strikethrough Strong Sub Summary Sup Table TableBody TableCaption TableCell TableFooter TableHead TableHeader TableRow Term TermList Text TextInput Time TouchableOpacity TouchableWithoutFeedback Underline View'.split(
    ' ',
  )
const PROPS =
  'accessibilityHint accessibilityLabel accessibilityLiveRegion accessibilityRole accessibilityState accessibilityValue alt aria-description aria-invalid aria-label autoCorrect defaultSource disabled editable focusable horizontal inputMode keyboardType level multiline nativeID numberOfLines onChangeText onClose onLayout onPress onScroll open ordered placeholder pointerEvents readOnly role secureTextEntry src testID external target href replace prefetch value checked selected onValueChange hitSlop tabIndex style id hidden aria-hidden aria-disabled aria-live aria-valuenow onLongPress refreshing onRefresh keyboardShouldPersistTaps scrollEventThrottle showsVerticalScrollIndicator showsHorizontalScrollIndicator label items options min max dateTime title'.split(
    ' ',
  )

test('no prop of any primitive is written with its call twice', () => {
  const twice: string[] = []
  for (const primitive of PRIMITIVES)
    for (const prop of PROPS)
      for (const [backend, compile] of Object.entries(backends)) {
        const source = `import { ${primitive} } from '@hozo/core'\nexport const A = () => <${primitive} ${prop}={f()} />\n`
        const jsx = compile(source)
          .map((output) => output.jsx)
          .join('\n')
        if (jsx.split('f()').length - 1 > 1) twice.push(`${backend} <${primitive} ${prop}>: ${jsx}`)
      }
  assert.deepEqual(twice, [])
})

test('a plan stays only where a backend would read the values out of order or twice', () => {
  const plan = (jsx: string) =>
    Object.fromEntries(
      Object.entries(backends).map(([backend, compile]) => [
        backend,
        /__hozoClassPlan/.test(
          compile(`import { View, Text } from '@hozo/core'\nexport const A = () => ${jsx}\n`)[0]!
            .jsx,
        ),
      ]),
    )
  // Both backends write `testID` before `accessibilityLabel`: in this
  // source order, no plan; in the other, one.
  assert.deepEqual(plan('<View testID={id()} accessibilityLabel={label()} />'), {
    web: false,
    native: false,
  })
  assert.deepEqual(plan('<View accessibilityLabel={label()} testID={id()} />'), {
    web: true,
    native: true,
  })
  // The class list is written first on both: after it, no plan.
  assert.deepEqual(plan('<View className={opaque()} accessibilityLabel={after()} />'), {
    web: false,
    native: false,
  })
  // Native writes `style` first; the Web keeps it last.
  assert.deepEqual(plan('<Text accessibilityLabel={label()} style={style()}>x</Text>'), {
    web: false,
    native: true,
  })
})

// The lists above are the shapes somebody thought of. These are not: each is
// also run as it was written, which says what its values should do.
test('a random class list runs its values once each, as written', () => {
  let state = 3039
  const below = (limit: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 2 ** 32) * limit)
  }
  const pick = (from: string[]) => from[below(from.length)]!
  const condition = () =>
    pick(['yes()', 'no()', 'flag', 'nobody', 'nobody.big', 'user.admin', 'flag && no()'])
  const leaf = () => pick(["'p-4'", "'m-2 z-10'", "'h-4 my-card'", 'opaque()', 'after()', 'flag'])
  const list = (depth: number): string => {
    const inner = () => (depth < 3 ? list(depth + 1) : leaf())
    const joined = () =>
      pick([`cx(${inner()}, ${inner()})`, `\`w-4 \${${inner()}} \${${inner()}}\``])
    return [
      leaf,
      joined,
      () => `${condition()} && ${joined()}`,
      () => `${condition()} ? ${inner()} : ${inner()}`,
    ][below(4)]!()
  }
  for (let count = 0; count < 300; count++) {
    const before = pick(['', 'key={flag} ', 'accessibilityLabel={label()} '])
    const jsx = `<View ${before}className={${list(0)}} testID={id()} />`
    const outcome = (written: string, styles: string) => {
      const calls: string[] = []
      try {
        run(written, styles, calls)
      } catch {
        return 'throws'
      }
      return calls.join()
    }
    const source = `import { View, cx } from '@hozo/core'\nexport const A = () => ${jsx}\n`
    for (const [backend, compile] of Object.entries(backends)) {
      const output = compile(source)[0]!
      assert.equal(
        outcome(output.jsx, backend === 'native' ? output.styles : '{}'),
        outcome(jsx, '{}'),
        `${backend}: ${jsx}`,
      )
    }
  }
})
