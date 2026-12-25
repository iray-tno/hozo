import assert from 'node:assert/strict'
import test from 'node:test'
import { DataTexture } from 'three'
import { createNoiseTexture, createSoftTexture } from './textures.ts'

test('the textures are deterministic DOM-free images', () => {
  assert.equal(typeof globalThis.document, 'undefined')
  for (const create of [createNoiseTexture, createSoftTexture]) {
    const [first, second] = [create(), create()]
    assert.ok(first instanceof DataTexture)
    assert.equal(first.image.data.length, first.image.width * first.image.height * 4)
    assert.deepEqual(first.image.data, second.image.data)
  }
})

test('two layers of the noise are in one texel, so that a lookup can go between them', () => {
  const { data, width } = createNoiseTexture().image
  const at = (x: number, y: number) => (((y + width) % width) * width + ((x + width) % width)) * 4
  for (let i = 0; i < width; i++) assert.equal(data[at(i, 5) + 1], data[at(i + 37, 5 + 17)])
})

test('the glow is brightest in the middle and gone at the edge', () => {
  const { data, width } = createSoftTexture().image
  const at = (x: number) => data[((width / 2) * width + x) * 4]
  assert.ok(at(width / 2) > 230)
  assert.equal(at(0), 0)
  for (let x = 1; x <= width / 2; x++) assert.ok(at(x) >= at(x - 1))
})
