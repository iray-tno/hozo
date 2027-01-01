// The app's launcher icons, drawn from the site's own mark.
//
// Expo wants PNGs and the mark is an SVG path of straight lines, so this fills
// that path itself rather than bring in a renderer for it. Run it after the
// mark changes: `node scripts/app-icon.mjs`. `app-icon.test.mjs` fails until
// then.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const MARK = new URL('../../../apps/landing/public/favicon.svg', import.meta.url)
const SIZE = 1024
const ROWS = 8

/** The mark's corners, and the box they are drawn in. */
export function readMark(svg = readFileSync(MARK, 'utf8')) {
  const viewBox = Number(/viewBox="0 0 (\d+) \1"/.exec(svg)?.[1])
  const path = /class="mark" d="([^"]+)"/.exec(svg)?.[1]
  const colour = (name) => new RegExp(`\\.${name} \\{ fill: #([0-9a-f]{6}) \\}`).exec(svg)?.[1]
  if (!viewBox || !path || !colour('tile') || !colour('mark'))
    throw new Error('favicon.svg is no longer one square tile with one filled mark')
  const points = []
  let [x, y] = [0, 0]
  for (const [, command, values] of path.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const numbers = values
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number)
    if (command === 'Z') continue
    if (command === 'H') x = numbers[0]
    else if (command === 'V') y = numbers[0]
    else if (command === 'M' || command === 'L') [x, y] = numbers
    else throw new Error(`favicon.svg draws its mark with ${command}, which this cannot fill`)
    points.push([x, y])
  }
  return { viewBox, points, tile: `#${colour('tile')}`, mark: `#${colour('mark')}` }
}

/**
 * The mark at `scale` of its own size, in the middle of the picture, over
 * `background` or over nothing.
 */
function draw({ viewBox, points, mark }, scale, background) {
  const unit = (SIZE / viewBox) * scale
  const at = (value) => SIZE / 2 + (value - viewBox / 2) * unit
  const corners = points.map(([x, y]) => [at(x), at(y)])
  const channels = (hex) =>
    [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16))
  const ink = channels(mark)
  const ground = background ? channels(background) : ink
  const png = new PNG({ width: SIZE, height: SIZE })
  for (let row = 0; row < SIZE; row++) {
    // How much of each pixel the mark covers: exact across, sampled down.
    const cover = new Float64Array(SIZE)
    for (let n = 0; n < ROWS; n++) {
      const y = row + (n + 0.5) / ROWS
      const crossings = corners
        .flatMap(([x1, y1], i) => {
          const [x2, y2] = corners[(i + 1) % corners.length]
          return y1 <= y !== y2 <= y ? [x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)] : []
        })
        .sort((a, b) => a - b)
      for (let i = 0; i < crossings.length; i += 2)
        for (let x = Math.floor(crossings[i]); x < crossings[i + 1]; x++)
          cover[x] += (Math.min(x + 1, crossings[i + 1]) - Math.max(x, crossings[i])) / ROWS
    }
    for (let x = 0; x < SIZE; x++) {
      const offset = (row * SIZE + x) * 4
      for (let c = 0; c < 3; c++)
        png.data[offset + c] = Math.round(ground[c] + (ink[c] - ground[c]) * cover[x])
      png.data[offset + 3] = background ? 255 : Math.round(255 * cover[x])
    }
  }
  return png
}

/** Each file by its name in `assets/`. */
export function drawIcons(mark = readMark()) {
  return {
    // Square and opaque: iOS rounds the corners itself and refuses an alpha.
    'icon.png': draw(mark, 1, mark.tile),
    // Android shows the middle 72 of these 108 units, under a shape of the
    // launcher's own. Two thirds of the size puts the mark where the tile has
    // it, and its corners inside the 66 units no shape cuts.
    'adaptive-icon.png': draw(mark, 72 / 108),
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const assets = new URL('../assets/', import.meta.url)
  mkdirSync(assets, { recursive: true })
  for (const [name, png] of Object.entries(drawIcons()))
    writeFileSync(new URL(name, assets), PNG.sync.write(png))
}
