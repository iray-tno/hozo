// The fixture draws a single solid red square on a grey background. Derive
// screen coordinates from its pixels, not RN window coordinates minus insets.
export function findPin({ width, height, data }, size) {
  let left = width
  let top = height
  let right = -1
  let bottom = -1
  let count = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      if (data[i] < 190 || data[i + 1] > 65 || data[i + 2] > 65) continue
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
      count++
    }
  }
  if (
    count < size * size * 0.95 ||
    Math.abs(right - left + 1 - size) > 1 ||
    Math.abs(bottom - top + 1 - size) > 1
  )
    return null
  return [Math.round((left + right) / 2), bottom + 1]
}
