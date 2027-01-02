import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { exportScene, serializeCanvasSvg } from '../src/canvas-svg.ts'

const png = `data:image/png;base64,${readFileSync(new URL('../assets/canvas-emerald.png', import.meta.url), 'base64')}`
const [group] = exportScene(png)
const [clip, image, label] = group.children[0].children
const [path] = clip.children
function serialize(node, patch) {
  return serializeCanvasSvg([{ ...node, props: { ...node.props, ...patch } }], png)
}

test('exports the viewport with local clips and an embedded image', () => {
  const svg = serializeCanvasSvg([group, group], png)
  assert.match(svg, /width="160" height="96" viewBox="10 5 160 96"/)
  assert.match(svg, /translate\(20 15\).*translate\(4 0\)/)
  assert.ok(svg.includes(`href="${png}"`))
  for (const id of ['clip0', 'clip1']) {
    assert.ok(svg.includes(`id="${id}"`))
    assert.ok(svg.includes(`url(#${id})`))
  }
})

test('keeps text as text and rejects invalid XML or injected attributes', () => {
  const svg = serialize(label, { text: `</text><script>"&'⚓` })
  assert.ok(svg.includes('&lt;/text&gt;&lt;script&gt;&quot;&amp;&apos;⚓'))
  for (const text of ['\0', '\udfff', 'a\nb'])
    assert.throws(() => serialize(label, { text }), /XML/)
  assert.throws(() => serialize(path, { path: 'M0 0" onload="alert(1)' }), /polygon/)
  assert.throws(() => serialize(path, { fill: 'url(https://example.org)' }), /fill/)
  assert.throws(() => serialize(group, { transform: { translateX: Infinity } }), /finite/)
  assert.throws(() => serialize(clip, { width: 0 }), /positive/)
})

test('rejects untrusted sources even if passed as the asset', () => {
  for (const source of [
    1,
    'https://example.org/a.png',
    'javascript:alert(1)',
    'data:image/svg+xml,<svg/>',
    `${png}" onload="evil()`,
  ]) {
    for (const asset of [png, source])
      assert.throws(() => serializeCanvasSvg(exportScene(source), asset), /PNG/)
  }
  assert.throws(() => serializeCanvasSvg(exportScene(png), `${png}A`), /PNG/)
})

test('fails the whole document for unsupported drawing operations', () => {
  assert.throws(() => serializeCanvasSvg([group, { kind: 'circle', props: {} }], png), /node/)
  assert.throws(() => serialize(group, { blur: 1 }), /blur/)
  assert.throws(() => serialize(group, { transform: { scale: 2 } }), /scale/)
  assert.throws(() => serialize(label, { fontFamily: 'Missing' }), /fontFamily/)
  assert.throws(() => serialize(image, { indices: [0, 1, 2] }), /mapping/)
  assert.throws(
    () => serialize(image, { texture: { ...image.props.texture, coordinates: [] } }),
    /mapping/,
  )
  assert.throws(() => serialize(image, { texture: { ...image.props.texture, tint: {} } }), /tint/)
})
