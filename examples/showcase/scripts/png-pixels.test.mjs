import assert from 'node:assert/strict'
import test from 'node:test'
import { height, verifyPixels, width } from '../src/png-pixels.ts'

for (const scale of [1, 1.5, 2]) {
  test(`PNG at ${scale}x rejects wrong dimensions, missing resources and unclipped paint`, () => {
    const w = width * scale
    const h = height * scale
    const rgba = new Uint8Array(w * h * 4)
    const check = () => verifyPixels(w, h, scale, rgba)
    function paint(x, y, color) {
      rgba.set(color, 4 * (Math.floor(y * scale) * w + Math.floor(x * scale)))
    }
    assert.throws(() => verifyPixels(h, w, scale, rgba), /dimensions/)
    assert.throws(check, /Path/)
    paint(32, 28, [37, 99, 235, 255])
    assert.throws(check, /Texture/)
    paint(105, 27, [16, 185, 129, 255])
    assert.throws(check, /Text/)
    paint(20, 70, [0, 0, 0, 255])
    check()
    paint(74, 28, [37, 99, 235, 255])
    assert.throws(check, /Clip/)
    paint(4, 4, [255, 255, 255, 255])
    assert.throws(check, /transparent/)
  })
}
