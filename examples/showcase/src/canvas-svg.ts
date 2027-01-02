import type { CanvasScene, CanvasSceneNode } from '@hozo/canvas'
import { exportScene, exportViewport } from './export-scene.ts'

export { exportScene }

function only(props: object, keys: string[]) {
  for (const [key, value] of Object.entries(props)) {
    if (value !== undefined && !keys.includes(key))
      throw new Error(`Unsupported SVG property: ${key}`)
  }
}

function finite(n: number) {
  if (!Number.isFinite(n)) throw new Error('Expected a finite SVG coordinate')
  return n
}

function positive(n: number | undefined) {
  if (n === undefined || finite(n) <= 0) throw new Error('Expected a positive SVG size')
  return n
}

function fill(color: unknown) {
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color))
    throw new Error('Expected a solid RGB fill')
  return color
}

function escapeText(text: string) {
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code < 32 || (code >= 0xd800 && code <= 0xdfff) || code === 0xfffe || code === 0xffff)
      throw new Error('Expected single-line XML text')
  }
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

// Only the fixture's two triangles map one complete, untinted image.
function image(props: Extract<CanvasSceneNode, { kind: 'triangle-mesh' }>['props'], png: string) {
  only(props, ['vertices', 'indices', 'texture'])
  const { texture, vertices, indices } = props
  if (
    !texture ||
    texture.source !== png ||
    typeof png !== 'string' ||
    !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(png)
  )
    throw new Error('Expected the bundled PNG')
  only(texture, ['source', 'coordinates', 'filter'])
  const [a, b, c, d] = vertices
  const uv = texture.coordinates
  if (
    vertices.length !== 4 ||
    !a ||
    !b ||
    !c ||
    !d ||
    a.x !== d.x ||
    a.y !== b.y ||
    b.x !== c.x ||
    c.y !== d.y ||
    indices?.length !== 6 ||
    [0, 1, 2, 0, 2, 3].some((index, i) => indices[i] !== index) ||
    texture.filter !== 'nearest' ||
    uv.length !== 4 ||
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].some(([x, y], i) => uv[i]?.x !== x || uv[i]?.y !== y)
  )
    throw new Error('Unsupported SVG texture mapping')
  return `<image x="${finite(a.x)}" y="${finite(a.y)}" width="${positive(b.x - a.x)}" height="${positive(d.y - a.y)}" preserveAspectRatio="none" image-rendering="pixelated" href="${png}"/>`
}

// Serialize the current logical viewport. The host supplies the trusted
// asset independently of the scene. Never resolve a scene URL here.
export function serializeCanvasSvg(scene: CanvasScene, bundledPng: string) {
  let nextClip = 0
  function render(node: CanvasSceneNode): string {
    switch (node.kind) {
      case 'group': {
        only(node.props, ['transform'])
        const transform = node.props.transform ?? {}
        only(transform, ['translateX', 'translateY'])
        return `<g transform="translate(${finite(transform.translateX ?? 0)} ${finite(transform.translateY ?? 0)})">${node.children.map(render).join('')}</g>`
      }
      case 'clip': {
        only(node.props, ['x', 'y', 'width', 'height'])
        const { x = 0, y = 0, width, height } = node.props
        const id = `clip${nextClip++}`
        return `<defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse"><rect x="${finite(x)}" y="${finite(y)}" width="${positive(width)}" height="${positive(height)}"/></clipPath></defs><g clip-path="url(#${id})">${node.children.map(render).join('')}</g>`
      }
      case 'path': {
        only(node.props, ['path', 'fill'])
        const { path } = node.props
        // Absolute polygon commands with explicit, space-separated operands.
        if (
          typeof path !== 'string' ||
          !/^M-?\d+ -?\d+(?: (?:L-?\d+ -?\d+|[HV]-?\d+)){2,} Z$/.test(path) ||
          path.match(/-?\d+/g)?.some((value) => !Number.isSafeInteger(Number(value)))
        )
          throw new Error('Unsupported SVG polygon')
        return `<path d="${path}" fill="${fill(node.props.fill)}"/>`
      }
      case 'triangle-mesh':
        return image(node.props, bundledPng)
      case 'text': {
        only(node.props, ['x', 'y', 'fontSize', 'fill', 'text', 'decorative'])
        const { x, y, fontSize, text } = node.props
        return `<text x="${finite(x)}" y="${finite(y)}" font-family="sans-serif" font-size="${positive(fontSize)}" fill="${fill(node.props.fill)}" xml:space="preserve">${escapeText(text)}</text>`
      }
      default:
        throw new Error(`Unsupported SVG node: ${node.kind}`)
    }
  }
  const { width, height, viewBox } = exportViewport
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox.join(' ')}">${scene.map(render).join('')}</svg>`
}
