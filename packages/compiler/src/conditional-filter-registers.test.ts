import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile } from './index.ts'

// #1230. Tailwind keeps each filter function in its own register and reads
// them all in one `filter`, so `md:blur-sm grayscale` is
// `blur(8px) grayscale(100%)` at md. Hozo's md rule joined only its own
// `blur(8px)`, dropping the base grayscale.
function css(classes: string): string {
  return compile(`import { View } from '@hozo/core'
export function C() { return <View className="${classes}" /> }`)[0]!.css
}

test('filter functions under different conditions are registers read by one filter', () => {
  const split = css('md:blur-sm grayscale')
  assert.match(split, /@property --hozo-blur \{[^}]*inherits: false/)
  assert.match(split, /--hozo-grayscale: grayscale\(100%\);/)
  assert.match(split, /@media[^{]*\{\s*\.[\w-]+ \{[^}]*--hozo-blur: blur\(8px\);/)
  assert.match(
    split,
    /filter: var\(--hozo-blur,\) var\(--hozo-brightness,\) var\(--hozo-contrast,\) var\(--hozo-grayscale,\) var\(--hozo-hue-rotate,\) var\(--hozo-invert,\) var\(--hozo-saturate,\) var\(--hozo-sepia,\) var\(--hozo-drop-shadow,\);/,
  )
})

test('a drop shadow stays when another condition writes another function', () => {
  // The rule for the condition was `filter: blur(8px)` alone, so the shadow
  // went away with it.
  const split = css('drop-shadow-2xl md:blur-sm')
  assert.match(split, /--hozo-drop-shadow: drop-shadow\(0 25px 25px rgb\(0 0 0 \/ 0\.15\)\);/)
  assert.match(
    split,
    /@media[^{]*\{\s*\.[\w-]+ \{\s*--hozo-blur: blur\(8px\);\s*filter: [^;]*var\(--hozo-drop-shadow,\);/,
  )
})

test('a colour under a condition repaints the shadow of another', () => {
  // Both rules were empty.
  const filter = css('drop-shadow-2xl md:drop-shadow-red-500')
  assert.match(
    filter,
    /@media[^{]*\{\s*\.[\w-]+ \{\s*--hozo-drop-shadow-color: oklch\([^)]*\);\s*--hozo-drop-shadow: var\(--hozo-drop-shadow-size\);\s*\}/,
  )
  const text = css('text-shadow-2xs md:text-shadow-red-500')
  assert.match(text, /text-shadow: 0 1px 0 var\(--hozo-text-shadow-color, rgb\(0 0 0 \/ 0\.15\)\);/)
  assert.match(text, /@media[^{]*\{\s*\.[\w-]+ \{\s*--hozo-text-shadow-color: oklch\([^)]*\);\s*\}/)
})

test('backdrop filters read opacity before saturate, as Tailwind does', () => {
  const split = css('md:backdrop-blur-sm backdrop-opacity-50')
  assert.match(split, /-webkit-backdrop-filter: var\(--hozo-backdrop-blur,\)/)
  assert.match(
    split,
    /backdrop-filter: var\(--hozo-backdrop-blur,\) var\(--hozo-backdrop-brightness,\) var\(--hozo-backdrop-contrast,\) var\(--hozo-backdrop-grayscale,\) var\(--hozo-backdrop-hue-rotate,\) var\(--hozo-backdrop-invert,\) var\(--hozo-backdrop-opacity,\) var\(--hozo-backdrop-saturate,\) var\(--hozo-backdrop-sepia,\);/,
  )
})

test('literal backdrop filters use the register order, including the Safari prefix', () => {
  for (const classes of [
    'backdrop-sepia backdrop-saturate-150 backdrop-opacity-50',
    'backdrop-opacity-50 backdrop-saturate-150 backdrop-sepia',
    'hover:backdrop-sepia hover:backdrop-saturate-150 hover:backdrop-opacity-50',
  ]) {
    const output = css(classes)
    const declarations = [...output.matchAll(/(?:-webkit-)?backdrop-filter: ([^;]+);/g)]
    assert.equal(declarations.length, 2, output)
    for (const [, value] of declarations)
      assert.equal(value, 'opacity(50%) saturate(150%) sepia(100%)', classes)
    assert.doesNotMatch(output, /@property --hozo-backdrop/, classes)
  }
})

test('a responsive reset turns off a chain composed by earlier conditions', () => {
  const output = css('md:blur-sm grayscale lg:filter-none')
  assert.match(output, /--hozo-grayscale: grayscale\(100%\);/)
  assert.match(output, /@media \(width >= 768px\)[\s\S]*--hozo-blur: blur\(8px\);/)
  assert.match(output, /@media \(width >= 1024px\) \{\s*\.hozo-0 \{\s*filter: none;\s*\}/)
})

test('one condition or the same functions keep literal output', () => {
  for (const classes of [
    'blur-sm grayscale',
    'blur-sm md:blur-lg',
    'drop-shadow-md drop-shadow-red-500',
    'drop-shadow-md md:drop-shadow-lg',
    'text-shadow-md text-shadow-red-500',
    'text-shadow-md md:text-shadow-none',
  ]) {
    // A child may inherit the colour. Only the writer is needed here:
    // the parent's effect must stay literal, with no register reads.
    const output = css(classes)
    assert.doesNotMatch(output, /--hozo-(blur|grayscale|(?:drop|text)(?!-shadow-color:))/, classes)
    if (classes.includes('red-500')) assert.match(output, /--hozo-(drop|text)-shadow-color:/)
  }
})
