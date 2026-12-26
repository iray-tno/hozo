import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat } from 'three'

/** Values of a lattice of random numbers, two layers to a texel so that one lookup spans both. */
export function createNoiseTexture() {
  const size = 64
  let state = 0x2f6e2b1
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state >>> 24
  }
  const layer = Uint8Array.from({ length: size * size }, random)
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (y * size + x) * 4
      pixels[at] = layer[y * size + x]
      // The next layer up is the same one, shifted.
      pixels[at + 1] = layer[((y + 17) % size) * size + ((x + 37) % size)]
      pixels[at + 3] = 255
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

/** A soft round glow, brightest in the middle. */
export function createSoftTexture() {
  const size = 64
  const pixels = new Uint8Array(size * size * 4).fill(255)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const out = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      const at = (y * size + x) * 4
      pixels.fill(Math.round(255 * Math.max(0, 1 - out) ** 2.2), at, at + 3)
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
