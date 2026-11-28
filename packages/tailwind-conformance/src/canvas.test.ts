import assert from 'node:assert/strict'
import test from 'node:test'

import { compareCanvasCandidate } from './canvas.ts'

test('Canvas paint lowers palette alpha modifiers on both Web and Native', () => {
  const web = compareCanvasCandidate('fill-blue-500/50', false)
  assert.equal(web.verdict, 'COVERED')
  assert.equal(web.replacement, 'fill="oklch(62.3% 0.214 259.815 / 0.5)"')

  const native = compareCanvasCandidate('fill-blue-500/50', true)
  assert.equal(native.verdict, 'COVERED')
  assert.equal(native.replacement, 'fill="rgba(43, 127, 255, 0.5)"')
})

test('Canvas paint refuses unknown tokens and CSS-inherited colour keywords', () => {
  for (const candidate of [
    'fill-unknown-999',
    'stroke-brand/50',
    'fill-current',
    'fill-inherit',
    'stroke-current',
    'stroke-inherit',
  ]) {
    for (const native of [false, true]) {
      const result = compareCanvasCandidate(candidate, native)
      assert.equal(result.verdict, 'REFUSED', `${candidate} (native=${native})`)
    }
  }
})

test('Canvas conformance probes RoundedRect, Text, and Group shape-specific utilities', () => {
  for (const [candidate, restrictedTo, expectedNative] of [
    ['rounded-lg', 'Canvas.RoundedRect', 'radius={8}'],
    ['text-blue-500', 'Canvas.Text', 'fill="#2b7fff"'],
    ['text-lg', 'Canvas.Text', 'fontSize={18} lineHeight={1.555556}'],
    ['font-mono', 'Canvas.Text', 'fontFamily="monospace"'],
    ['font-bold', 'Canvas.Text', 'fontWeight="700"'],
    ['italic', 'Canvas.Text', 'fontStyle="italic"'],
    ['text-center', 'Canvas.Text', 'textAlign="center"'],
    ['leading-tight', 'Canvas.Text', 'lineHeight={1.25}'],
    ['max-w-xs', 'Canvas.Text', 'maxWidth={320}'],
    ['translate-x-4', 'Canvas.Group', 'transform={{ translateX: 16 }}'],
    ['scale-110', 'Canvas.Group', 'transform={{ scaleX: 1.1, scaleY: 1.1 }}'],
    ['rotate-45', 'Canvas.Group', 'transform={{ rotate: 45 }}'],
    ['skew-x-6', 'Canvas.Group', 'transform={{ skewX: 6 }}'],
  ] as const) {
    const native = compareCanvasCandidate(candidate, true)
    assert.equal(native.verdict, 'COVERED', candidate)
    assert.equal(native.restrictedTo, restrictedTo, candidate)
    assert.equal(native.replacement, expectedNative, candidate)

    const web = compareCanvasCandidate(candidate, false)
    assert.equal(web.verdict, 'COVERED', candidate)
    assert.equal(web.restrictedTo, restrictedTo, candidate)
  }

  for (const refused of [
    'rounded-t-lg',
    'rounded-[50%]',
    'text-justify',
    'leading-6',
    'max-w-full',
    'translate-x-1/2',
    'skew-x-90',
    'scale-z-50',
    'rotate-x-45',
  ]) {
    for (const native of [false, true]) {
      const result = compareCanvasCandidate(refused, native)
      assert.equal(result.verdict, 'REFUSED', `${refused} (native=${native})`)
    }
  }
})

test('Canvas lowers bg, uniform border, pixel box size, blendMode, strokeDash, blur, shadow, and text decoration', () => {
  for (const [candidate, restrictedTo, expectedNative] of [
    ['bg-blue-500/50', undefined, 'fill="rgba(43, 127, 255, 0.5)"'],
    ['bg-[#ff0000]', undefined, 'fill="#ff0000"'],
    ['border-red-500', undefined, 'stroke="#fb2c36"'],
    ['border-2', undefined, 'strokeWidth={2}'],
    ['border-[2rem]', undefined, 'strokeWidth={32}'],
    ['border-dashed', undefined, 'strokeDash={[6, 4]}'],
    ['border-dotted', undefined, 'strokeDash={[2, 2]}'],
    ['border-solid', undefined, 'strokeDash={[]}'],
    ['border-none', undefined, 'stroke="none"'],
    ['w-16', undefined, 'width={64}'],
    ['h-10', undefined, 'height={40}'],
    ['size-12', undefined, 'width={48} height={48}'],
    ['w-[10px]', undefined, 'width={10}'],
    ['mix-blend-multiply', undefined, 'blendMode="multiply"'],
    ['blur-md', undefined, 'blur={12}'],
    ['blur-none', undefined, 'blur={0}'],
    ['blur-[2rem]', undefined, 'blur={32}'],
    [
      'drop-shadow-md',
      undefined,
      'shadow={{ offsetX: 0, offsetY: 3, blur: 3, color: "rgba(0, 0, 0, 0.12)" }}',
    ],
    ['drop-shadow-none', undefined, 'shadow={[]}'],
    ['drop-shadow-blue-500', undefined, 'shadowColor="#2b7fff"'],
    [
      'shadow-xs',
      undefined,
      'shadow={{ offsetX: 0, offsetY: 1, blur: 2, color: "rgba(0, 0, 0, 0.05)" }}',
    ],
    ['shadow-none', undefined, 'shadow={[]}'],
    ['shadow-blue-500', undefined, 'shadowColor="#2b7fff"'],
    [
      'text-shadow-xs',
      'Canvas.Text',
      'shadow={{ offsetX: 0, offsetY: 1, blur: 1, color: "rgba(0, 0, 0, 0.2)" }}',
    ],
    ['text-shadow-blue-500', 'Canvas.Text', 'shadowColor="#2b7fff"'],
    ['uppercase', 'Canvas.Text', 'textTransform="uppercase"'],
    ['underline', 'Canvas.Text', 'textDecorationLine="underline"'],
    ['line-through', 'Canvas.Text', 'textDecorationLine="line-through"'],
    ['decoration-blue-500', 'Canvas.Text', 'textDecorationColor="#2b7fff"'],
    ['decoration-2', 'Canvas.Text', 'textDecorationThickness={2}'],
    ['decoration-dashed', 'Canvas.Text', 'textDecorationStyle="dashed"'],
    ['skew-y-12', 'Canvas.Group', 'transform={{ skewY: 12 }}'],
  ] as const) {
    const native = compareCanvasCandidate(candidate, true)
    assert.equal(native.verdict, 'COVERED', `${candidate} (native)`)
    assert.equal(native.restrictedTo, restrictedTo, `${candidate} (native)`)
    assert.equal(native.replacement, expectedNative, `${candidate} (native)`)

    const web = compareCanvasCandidate(candidate, false)
    assert.equal(web.verdict, 'COVERED', `${candidate} (web)`)
    assert.equal(web.restrictedTo, restrictedTo, `${candidate} (web)`)
  }

  for (const refused of [
    'border-t-2',
    'border-t-red-500',
    'border-double',
    'w-full',
    'h-1/2',
    'size-[50%]',
    'mix-blend-plus-darker',
    'shadow-md',
    'shadow-inner',
    'blur-[1.5em]',
    'blur-[var(--x)]',
    'decoration-wavy',
    'decoration-double',
    'decoration-[50%]',
  ]) {
    for (const native of [false, true]) {
      const result = compareCanvasCandidate(refused, native)
      assert.equal(result.verdict, 'REFUSED', `${refused} (native=${native})`)
    }
  }
})
