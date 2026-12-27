import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClassResolver } from '../../engine/src/class-resolver.ts'
import { compile, compileNative, openCandidateCache } from './index.ts'

const source = (classes: string) =>
  `import { View } from '@hozo/core'\nexport const A = () => <View className="${classes}" />`

/** The gap an element ends up with on the Web, by the last rule that applies. */
function webGap(classes: string): string | undefined {
  const [out] = compile(source(classes))
  assert.ok(out)
  assert.deepEqual(out.diagnostics, [], classes)
  return [...out.css.matchAll(/gap: (\w+)/g)].at(-1)?.[1]
}

/** The same on a device, by running what the compiler wrote. */
function nativeGap(classes: string, os: string): number | undefined {
  const [out] = compileNative(source(classes))
  assert.ok(out)
  assert.deepEqual(out.diagnostics, [], classes)
  const expression = out.jsx.match(/style=\{(.*?)\}>/)?.[1] ?? '[]'
  const styles = new Function(
    'hozoPlatform',
    `const hozoStyles = ${out.styles}\n${out.prelude.join('\n')}\nreturn [${expression}].flat(9)`,
  )((name: string) => name === os) as (false | { rowGap?: number })[]
  return Object.assign({}, ...styles.filter(Boolean)).rowGap
}

for (const [classes, web, ios, android] of [
  ['gap-1 web:gap-2', '8px', 4, 4],
  ['gap-1 native:gap-2', '4px', 8, 8],
  ['gap-1 ios:gap-2', '4px', 8, 4],
  ['gap-1 android:gap-2', '4px', 4, 8],
  ['gap-1 ios:gap-2 android:gap-3 web:gap-4', '16px', 8, 12],
  ['gap-1 not-web:gap-2', '4px', 8, 8],
  ['gap-1 not-native:gap-2', '8px', 4, 4],
  ['gap-1 not-ios:gap-2', '8px', 4, 8],
] as const) {
  test(`${classes} reaches only the platforms it names`, () => {
    // A variant wins over the class without one, whichever is written first.
    for (const written of [classes, classes.split(' ').reverse().join(' ')]) {
      assert.equal(webGap(written), web, `${written} on the Web`)
      assert.equal(nativeGap(written, 'ios'), ios, `${written} on iOS`)
      assert.equal(nativeGap(written, 'android'), android, `${written} on Android`)
    }
  })
}

test('a class for the other platform is not reported as missing on this one', () => {
  // React Native has no cursor and no `grid`; nobody asked it for one.
  const [native] = compileNative(source('web:cursor-pointer web:grid web:hover:underline p-1'))
  assert.deepEqual(native?.diagnostics, [])
  assert.doesNotMatch(native?.styles ?? '', /cursor|grid|underline/i)
  // The Web cannot ask whether bold text is on; `native:` does not ask it to.
  const [web] = compile(source('native:bold-text:p-4'))
  assert.deepEqual(web?.diagnostics, [])
})

test('a platform stacks with the other variants', () => {
  const [web] = compile(source('web:md:gap-2 dark:ios:gap-3'))
  assert.match(web?.css ?? '', /@media all \{\s*@media \(width >= 768px\)/)
  assert.doesNotMatch(web?.css ?? '', /12px/)
  const [native] = compileNative(source('web:md:gap-2 dark:ios:gap-3'))
  assert.match(native?.jsx ?? '', /__hozoDark && __hozoEnv_ios &&/)
  assert.doesNotMatch(native?.styles ?? '', /rowGap: 8/)
})

test('a class string only known while the app runs is settled the same way', () => {
  const cache = openCandidateCache()
  const classes = [
    'gap-1',
    'ios:gap-2',
    'native:p-2',
    'web:p-4',
    'web:cursor-pointer',
    'not-native:p-3',
    'not-ios:m-1',
  ]
  cache.scanFile('a.tsx', `const classes = '${classes.join(' ')}'`, 1)

  const sheet = cache.renderCss()
  assert.match(sheet, /web\\:p-4/)
  assert.match(sheet, /not-ios\\:m-1/)
  assert.doesNotMatch(sheet, /\.ios\\:gap-2|native\\:p-2/)

  const module = cache.renderNativeModule()
  for (const [os, expected] of [
    ['ios', { rowGap: 8, paddingTop: 8, marginTop: undefined }],
    ['android', { rowGap: 4, paddingTop: 8, marginTop: 4 }],
  ] as const) {
    const warned: string[] = []
    const { warn } = console
    console.warn = (message: string) => warned.push(message)
    try {
      const resolve = new Function(
        'createClassResolver',
        'Platform',
        `${module.replace(/^import .*$/gm, '').replaceAll('export const ', 'const ')}\nreturn hozoClasses`,
      )(createClassResolver, { OS: os }) as ReturnType<typeof createClassResolver>
      // As a development build does.
      resolve.warnUnknownClasses?.([])
      for (const written of [classes, [...classes].reverse()]) {
        const style = Object.assign({}, ...resolve(written.join(' '))) as Record<string, unknown>
        for (const [key, value] of Object.entries(expected)) assert.equal(style[key], value, os)
      }
      assert.deepEqual(warned, [], os)
    } finally {
      console.warn = warn
    }
  }
})
