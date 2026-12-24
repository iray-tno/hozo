import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile, compileNative, openCandidateCache } from './index.ts'

const source = (classes: string) =>
  `import { View } from '@hozo/core'\nexport const A = () => <View className="${classes}" />`

const INSETS = { top: 47, right: 10, bottom: 34, left: 5 }

/** What a phone with these insets draws, by running what the compiler wrote. */
function onDevice(classes: string, rtl = false): Record<string, unknown> {
  const [out] = compileNative(source(classes))
  assert.ok(out)
  assert.deepEqual(out.diagnostics, [], classes)
  const expression = out.jsx.match(/style=\{(.*)\}><\/View>/s)?.[1] ?? '[]'
  const styles = new Function(
    'useHozoSafeArea',
    'useHozoEnvironment',
    `const hozoStyles = ${out.styles}\n${out.prelude.join('\n')}\nreturn [${expression}].flat(9)`,
  )(
    () => INSETS,
    (query: string) => (query === 'rtl') === rtl,
  ) as (false | object)[]
  return Object.assign({}, ...styles.filter(Boolean))
}

function css(classes: string): string {
  const [out] = compile(source(classes))
  assert.deepEqual(out?.diagnostics, [], classes)
  return (
    out?.css
      .match(/\.hozo-0 \{([^}]*)\}/)?.[1]
      ?.replace(/\s+/g, ' ')
      .trim() ?? ''
  )
}

test('each side takes its own inset', () => {
  assert.equal(
    css('p-safe'),
    ['top', 'right', 'bottom', 'left']
      .map((side) => `padding-${side}: env(safe-area-inset-${side});`)
      .join(' '),
  )
  // A physical side stays where it is when the text runs the other way.
  assert.deepEqual(onDevice('p-safe'), {
    paddingTop: 47,
    paddingBottom: 34,
    paddingStart: 5,
    paddingEnd: 10,
  })
  assert.deepEqual(onDevice('p-safe', true), {
    paddingTop: 47,
    paddingBottom: 34,
    paddingStart: 10,
    paddingEnd: 5,
  })
  assert.deepEqual(onDevice('my-safe'), { marginTop: 47, marginBottom: 34 })
  assert.deepEqual(onDevice('absolute top-safe'), { position: 'absolute', top: 47 })
})

test('`or` is a minimum and `offset` is an addition, in the project spacing scale', () => {
  assert.equal(css('pt-safe-or-4'), 'padding-top: max(env(safe-area-inset-top), 16px);')
  assert.equal(css('pt-safe-offset-4'), 'padding-top: calc(env(safe-area-inset-top) + 16px);')
  assert.deepEqual(onDevice('pt-safe-or-4 pb-safe-or-10'), { paddingTop: 47, paddingBottom: 40 })
  assert.deepEqual(onDevice('pt-safe-offset-4'), { paddingTop: 63 })
  assert.deepEqual(onDevice('pt-safe-or-[60px]'), { paddingTop: 60 })
})

test('the spelling Tailwind has works on every side a device can answer', () => {
  assert.deepEqual(onDevice('mt-[env(safe-area-inset-top)]'), { marginTop: 47 })
  assert.deepEqual(onDevice('bottom-[env(safe-area-inset-bottom)]'), { bottom: 34 })
  assert.deepEqual(onDevice('pt-[max(env(safe-area-inset-top),1rem)]'), { paddingTop: 47 })
  assert.deepEqual(onDevice('pt-[calc(env(safe-area-inset-top)+--spacing(2))]'), { paddingTop: 55 })
})

test('an inset and a padding on the same side follow the cascade on both platforms', () => {
  // The narrower class wins, whichever is written first.
  for (const classes of ['pt-safe p-4', 'p-4 pt-safe']) {
    assert.match(css(classes), /padding-top: env\(safe-area-inset-top\);$/)
    assert.equal(onDevice(classes).paddingTop, 47)
  }
  for (const classes of ['p-safe pt-4', 'pt-4 p-safe']) {
    assert.match(css(classes), /padding-top: 16px;/)
    assert.doesNotMatch(css(classes), /inset-top/)
    assert.equal(onDevice(classes).paddingTop, 16)
    assert.equal(onDevice(classes).paddingBottom, 34)
  }
})

test('a class found while the app runs says that it cannot read the inset', () => {
  const cache = openCandidateCache()
  cache.scanFile('a.tsx', "const classes = 'pt-safe'", 1)
  assert.match(cache.renderCss(), /\.pt-safe/)
  assert.match(cache.renderNativeModule(), /"pt-safe": "`pt-safe` reads the device's safe area/)
})
