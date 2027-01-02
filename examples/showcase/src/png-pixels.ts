export const width = 160
export const height = 96

// Check the decoded PNG, including late resources. A successful encoder can
// still return a blank surface or a frame from before the texture loaded.
export function verifyPixels(
  w: number,
  h: number,
  scale: number,
  rgba: Uint8Array | Uint8ClampedArray,
) {
  if (
    w !== Math.round(width * scale) ||
    h !== Math.round(height * scale) ||
    rgba.length !== w * h * 4 ||
    !(scale > 0)
  )
    throw new Error('Unexpected PNG dimensions')
  const offset = (x: number, y: number) => 4 * (Math.floor(y * scale) * w + Math.floor(x * scale))
  function sample(x: number, y: number, expected: number[], label: string) {
    const i = offset(x, y)
    if (expected.some((channel, j) => Math.abs((rgba[i + j] ?? -255) - channel) > 6))
      throw new Error(label)
  }
  sample(4, 4, [0, 0, 0, 0], 'Background is not transparent')
  sample(32, 28, [37, 99, 235, 255], 'Path or transform missing')
  sample(74, 28, [0, 0, 0, 0], 'Clip missing')
  sample(105, 27, [16, 185, 129, 255], 'Texture unavailable. Try again after it loads.')
  for (let y = Math.floor(60 * scale); y < Math.floor(86 * scale); y++)
    for (let x = Math.floor(14 * scale); x < Math.floor(130 * scale); x++)
      if ((rgba[4 * (y * w + x) + 3] ?? 0) > 128) return
  throw new Error('Text missing')
}
