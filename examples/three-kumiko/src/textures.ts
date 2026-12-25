import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  UnsignedByteType,
} from 'three'

type RGB = readonly [number, number, number]

/** The same numbers on every host and every run, so the pixels are too. */
function sequence(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function texture(width: number, height: number, shade: Float32Array, tint: RGB) {
  const data = new Uint8Array(width * height * 4)
  for (let i = 0; i < shade.length; i++) {
    // `tint` is what a shade of 0 darkens towards; 1 is white, which leaves
    // the material's own colour alone.
    const light = Math.max(0, Math.min(1, shade[i]))
    for (let channel = 0; channel < 3; channel++) {
      data[i * 4 + channel] = Math.round(tint[channel] + (255 - tint[channel]) * light)
    }
    data[i * 4 + 3] = 255
  }
  const result = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType)
  result.colorSpace = SRGBColorSpace
  result.wrapS = result.wrapT = RepeatWrapping
  result.generateMipmaps = true
  result.minFilter = LinearMipmapLinearFilter
  result.magFilter = LinearFilter
  result.needsUpdate = true
  return result
}

/** Straight-grained timber (柾目), the cut these strips are made from. */
function straightGrain() {
  const width = 128
  const height = 64
  const random = sequence(7)
  const shade = new Float32Array(width * height)
  const lines = Array.from({ length: 11 }, (_, i) => ({
    at: ((i + 0.2 + random() * 0.6) / 11) * height,
    dark: 0.18 + random() * 0.36,
    wide: 0.5 + random() * 1.1,
    phase: random() * Math.PI * 2,
  }))
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const along = (x / width) * Math.PI * 2
      let value = 0.94 + Math.sin(y * 1.7 + Math.sin(along) * 0.6) * 0.03
      for (const line of lines) {
        const distance = Math.abs(y - line.at - Math.sin(along + line.phase) * 0.7)
        value -= line.dark * Math.max(0, 1 - Math.min(distance, height - distance) / line.wide)
      }
      shade[y * width + x] = value
    }
  }
  return texture(width, height, shade, [146, 88, 40])
}

/** Handmade paper (和紙): an uneven sheet with long fibres left in it. */
function paper() {
  const size = 256
  const random = sequence(19)
  const shade = new Float32Array(size * size)
  const wave = (2 * Math.PI) / size
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      shade[y * size + x] =
        0.8 +
        Math.sin(x * wave * 3 + Math.sin(y * wave * 2) * 1.6) * 0.035 +
        Math.sin(y * wave * 4 + Math.cos(x * wave * 3) * 1.3) * 0.035 +
        (random() - 0.5) * 0.07
    }
  }
  for (let fibre = 0; fibre < 150; fibre++) {
    let x = random() * size
    let y = random() * size
    let heading = random() * Math.PI * 2
    const bend = (random() - 0.5) * 0.09
    const strength = random() < 0.7 ? 0.16 : -0.2
    const steps = 14 + random() * 46
    for (let step = 0; step < steps; step++) {
      const at = (Math.floor(y) & (size - 1)) * size + (Math.floor(x) & (size - 1))
      shade[at] += strength
      x += Math.cos(heading) + size
      y += Math.sin(heading) + size
      heading += bend
    }
  }
  return texture(size, size, shade, [168, 132, 88])
}

/** Light spilled on whatever stands behind the panel: gone before the edge. */
function halo() {
  const size = 64
  const shade = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const reach = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      shade[y * size + x] = Math.max(0, 1 - reach) ** 2
    }
  }
  return texture(size, size, shade, [0, 0, 0])
}

/** Deterministic RGBA pixels: no DOM, Image, asset loading, or host canvas. */
export function createKumikoTextures() {
  return { grainTexture: straightGrain(), paperTexture: paper(), haloTexture: halo() }
}
