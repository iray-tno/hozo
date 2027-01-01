import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PNG } from 'pngjs'
import { drawIcons, readMark } from './app-icon.mjs'

const root = new URL('../', import.meta.url)
const { expo } = JSON.parse(readFileSync(new URL('app.json', root), 'utf8'))

test('the launcher icons are the site’s mark as it is now', () => {
  for (const [name, drawn] of Object.entries(drawIcons())) {
    const kept = PNG.sync.read(readFileSync(new URL(`assets/${name}`, root)))
    assert.ok(kept.data.equals(drawn.data), `${name} is old: run node scripts/app-icon.mjs`)
  }
})

test('the app names them, on the mark’s own tile', () => {
  const { icon, android } = expo
  const { foregroundImage, monochromeImage, backgroundColor } = android.adaptiveIcon
  for (const file of [icon, foregroundImage, monochromeImage])
    assert.ok(existsSync(new URL(file, root)), file)
  assert.equal(backgroundColor, readMark().tile)
})

test('no launcher’s shape cuts the mark', () => {
  const { width, height, data } = drawIcons()['adaptive-icon.png']
  const safe = (width * 66) / 108 / 2
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 0)
        assert.ok(Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2) <= safe, `${x},${y}`)
})
