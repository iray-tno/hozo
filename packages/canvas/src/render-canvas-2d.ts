import {
  type CanvasBlendMode,
  type CanvasPaint,
  type CanvasPaintProps,
  type CanvasScene,
  type CanvasSceneNode,
  type CanvasShadow,
  type CanvasTextureSource,
  type CanvasTextureWrap,
  type CanvasTransform,
  type ClipProps,
  canvasMeshTextureColor,
  canvasMeshTextureWrap,
  cssFontShorthand,
  isGradient,
  normalizedShadows,
  paintFills,
  paintStrokes,
  textDecorationSegment,
  triangleMeshColor,
  triangleMeshColorCss,
  triangleMeshIndices,
  triangleMeshTextureCoordinate,
  unhandledShape,
} from './scene.tsx'
import type { CanvasViewport } from './viewport.ts'
import { textLines } from './wrap-text.ts'

export type { CanvasViewport } from './viewport.ts'

type CanvasTextureImage = (source: CanvasTextureSource) => CanvasImageSource | undefined

const modulatedTextures = new WeakMap<object, Map<string, CanvasImageSource>>()
const unreadableTextures = new WeakSet<object>()
const mirroredTextures = new WeakMap<object, Map<string, CanvasImageSource>>()

/**
 * Canvas patterns only repeat. Build a two-tile period on each mirrored axis
 * once per decoded image, then repeat that period without folding triangle UVs.
 * Folding vertices alone would interpolate through the wrong side of a seam.
 */
function mirroredTexture(
  image: CanvasImageSource,
  wrapX: CanvasTextureWrap,
  wrapY: CanvasTextureWrap,
): CanvasImageSource | undefined {
  const mirrorX = wrapX === 'mirror'
  const mirrorY = wrapY === 'mirror'
  if (!mirrorX && !mirrorY) return image
  const key = `${mirrorX}/${mirrorY}`
  const cached = mirroredTextures.get(image)?.get(key)
  if (cached) return cached
  const dimensions = imageDimensions(image)
  if (!dimensions) return undefined
  const columns = mirrorX ? 2 : 1
  const rows = mirrorY ? 2 : 1
  const width = dimensions.width * columns
  const height = dimensions.height * rows
  const surface =
    typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(width, height)
      : typeof document === 'undefined'
        ? undefined
        : Object.assign(document.createElement('canvas'), { width, height })
  const context = surface?.getContext('2d')
  if (!surface || !context) return undefined
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      context.save()
      context.translate(x === 1 ? width : 0, y === 1 ? height : 0)
      context.scale(x === 1 ? -1 : 1, y === 1 ? -1 : 1)
      context.drawImage(image, 0, 0, dimensions.width, dimensions.height)
      context.restore()
    }
  }
  // At most three variants (X, Y, XY) belong to an image; the WeakMap does not
  // retain the decoded source after the scene/image cache releases it.
  const variants = mirroredTextures.get(image) ?? new Map<string, CanvasImageSource>()
  variants.set(key, surface)
  mirroredTextures.set(image, variants)
  return surface
}

function srgbToLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function linearToSrgb(channel: number): number {
  return channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055
}

/**
 * Canvas brightness/compositing operates on encoded channels rather than the
 * linear RGB Three.js multiplies. Pay this cost once per image/colour, not per
 * triangle/frame, and keep the subsequent affine draw path host-backed.
 */
function softwareModulatedTexture(
  image: CanvasImageSource,
  color: { r: number; g: number; b: number },
): CanvasImageSource | undefined {
  const dimensions = imageDimensions(image)
  if (!dimensions) return undefined
  const key = image as object
  if (unreadableTextures.has(key)) return undefined
  const cacheKey = `${color.r}/${color.g}/${color.b}`
  const variants = modulatedTextures.get(key)
  const cached = variants?.get(cacheKey)
  if (cached) return cached
  const surface =
    typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(dimensions.width, dimensions.height)
      : typeof document === 'undefined'
        ? undefined
        : Object.assign(document.createElement('canvas'), dimensions)
  if (!surface) return undefined
  const context = surface.getContext('2d', { willReadFrequently: true })
  if (!context) return undefined
  try {
    context.drawImage(image, 0, 0, dimensions.width, dimensions.height)
    const pixels = context.getImageData(0, 0, dimensions.width, dimensions.height)
    const multipliers = [color.r, color.g, color.b]
    // Only 256 encoded input values exist. Avoid millions of pow() calls when
    // a large static texture is tinted for the first time.
    const tables = multipliers.map((multiplier) =>
      Uint8ClampedArray.from({ length: 256 }, (_, value) =>
        Math.round(
          Math.max(0, Math.min(1, linearToSrgb(srgbToLinear(value / 255) * multiplier))) * 255,
        ),
      ),
    )
    for (let offset = 0; offset < pixels.data.length; offset += 4) {
      for (let channel = 0; channel < 3; channel += 1) {
        pixels.data[offset + channel] = tables[channel]![pixels.data[offset + channel] ?? 0]!
      }
    }
    context.putImageData(pixels, 0, 0)
  } catch {
    // A cross-origin image without CORS can be drawn but not read back. Report
    // the limitation once rather than quietly substituting an untinted image.
    if (!unreadableTextures.has(key)) {
      unreadableTextures.add(key)
      console.warn(
        '[hozo] Portable texture colour modulation requires a readable image (same-origin or CORS-enabled).',
      )
    }
    return undefined
  }
  const byColor = variants ?? new Map<string, CanvasImageSource>()
  // Animated colours must not retain an unbounded collection of pixel copies.
  const limit = Math.max(
    1,
    Math.min(8, Math.floor((16 * 1024 * 1024) / (dimensions.width * dimensions.height * 4))),
  )
  if (byColor.size >= limit) byColor.delete(byColor.keys().next().value!)
  byColor.set(cacheKey, surface)
  modulatedTextures.set(key, byColor)
  return surface
}

function applyTransform(context: CanvasRenderingContext2D, transform?: CanvasTransform) {
  if (!transform) return
  const originX = transform.originX ?? 0
  const originY = transform.originY ?? 0
  context.translate(transform.translateX ?? 0, transform.translateY ?? 0)
  if (originX !== 0 || originY !== 0) context.translate(originX, originY)
  if (transform.rotate) context.rotate((transform.rotate * Math.PI) / 180)
  context.scale(transform.scaleX ?? 1, transform.scaleY ?? 1)
  if (transform.skewX) {
    context.transform(1, 0, Math.tan((transform.skewX * Math.PI) / 180), 1, 0, 0)
  }
  if (transform.skewY) {
    context.transform(1, Math.tan((transform.skewY * Math.PI) / 180), 0, 1, 0, 0)
  }
  if (originX !== 0 || originY !== 0) context.translate(-originX, -originY)
}

/**
 * A paint as Canvas2D wants it: a colour string, or a gradient object.
 *
 * Built per draw rather than cached. A gradient belongs to the context
 * and to the transform in force when it was made, so one kept across
 * frames would paint against a transform that has moved.
 */
function paintStyle(
  context: CanvasRenderingContext2D,
  paint: CanvasPaint,
): string | CanvasGradient {
  if (!isGradient(paint)) return paint
  const gradient =
    paint.kind === 'linear'
      ? context.createLinearGradient(paint.from.x, paint.from.y, paint.to.x, paint.to.y)
      : // The inner radius is zero and the two centres are the same,
        // which is the single-circle form both platforms share.
        context.createRadialGradient(
          paint.center.x,
          paint.center.y,
          0,
          paint.center.x,
          paint.center.y,
          paint.radius,
        )
  for (const stop of paint.stops) gradient.addColorStop(stop.offset, stop.color)
  return gradient
}

function canvas2DBlendMode(mode: CanvasBlendMode): GlobalCompositeOperation {
  return mode === 'normal' ? 'source-over' : mode
}

function applyPaint(context: CanvasRenderingContext2D, paint: CanvasPaintProps) {
  context.globalAlpha *= paint.opacity ?? 1
  if (paint.blendMode) context.globalCompositeOperation = canvas2DBlendMode(paint.blendMode)
  if (paint.blur !== undefined) {
    context.filter = paint.blur > 0 ? `blur(${paint.blur}px)` : 'none'
  }
  if (paint.fill && paint.fill !== 'none') context.fillStyle = paintStyle(context, paint.fill)
  if (paint.stroke && paint.stroke !== 'none') {
    context.strokeStyle = paintStyle(context, paint.stroke)
  }
  if (paint.strokeWidth !== undefined) context.lineWidth = paint.strokeWidth
  if (paint.strokeDash !== undefined && typeof context.setLineDash === 'function') {
    context.setLineDash([...paint.strokeDash])
  }
  if (paint.lineCap) context.lineCap = paint.lineCap
  if (paint.lineJoin) context.lineJoin = paint.lineJoin
}

function drawWithShadows(
  context: CanvasRenderingContext2D,
  props: { shadow?: CanvasShadow | readonly CanvasShadow[]; shadowColor?: string },
  draw: () => void,
) {
  const shadows = normalizedShadows(props.shadow, props.shadowColor)
  if (shadows.length === 0) {
    draw()
    return
  }
  if (shadows.length === 1) {
    const layer = shadows[0]!
    context.shadowOffsetX = layer.offsetX
    context.shadowOffsetY = layer.offsetY
    context.shadowBlur = layer.blur
    context.shadowColor = layer.color
    draw()
    return
  }
  for (const layer of shadows) {
    context.save()
    context.shadowOffsetX = layer.offsetX
    context.shadowOffsetY = layer.offsetY
    context.shadowBlur = layer.blur
    context.shadowColor = layer.color
    draw()
    context.restore()
  }
  context.save()
  context.shadowColor = 'transparent'
  context.shadowBlur = 0
  context.shadowOffsetX = 0
  context.shadowOffsetY = 0
  draw()
  context.restore()
}

function paints(
  paint: CanvasPaintProps,
  context: CanvasRenderingContext2D,
  fillRule?: CanvasFillRule,
) {
  if (paintFills(paint)) context.fill(fillRule)
  if (paintStrokes(paint)) context.stroke()
}

function pathForClip(context: CanvasRenderingContext2D, props: Omit<ClipProps, 'children'>) {
  if (props.path !== undefined) {
    if (typeof Path2D === 'undefined') {
      throw new Error(
        'This browser does not support Path2D, which Canvas.Path and path clips require.',
      )
    }
    context.clip(new Path2D(props.path))
    return
  }
  context.beginPath()
  context.rect(props.x ?? 0, props.y ?? 0, props.width ?? 0, props.height ?? 0)
  context.clip()
}

function trianglePath(
  context: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
) {
  context.beginPath()
  context.moveTo(a.x, a.y)
  context.lineTo(b.x, b.y)
  context.lineTo(c.x, c.y)
  context.closePath()
}

/**
 * The linear ramp whose alpha is one barycentric coordinate.
 *
 * That coordinate is zero on the edge opposite `vertex`, one at the
 * vertex, and linear between them. Three such premultiplied contributions
 * add to the same Gouraud colour Skia's Vertices computes. This is four
 * bounded fills per face (one clear plus three contributions), not an
 * accuracy-dependent tessellation that can explode with colour contrast.
 */
function vertexContribution(
  context: CanvasRenderingContext2D,
  vertex: { x: number; y: number },
  edgeA: { x: number; y: number },
  edgeB: { x: number; y: number },
  color: { r: number; g: number; b: number; a?: number },
) {
  const edgeX = edgeB.x - edgeA.x
  const edgeY = edgeB.y - edgeA.y
  const edgeLengthSquared = edgeX * edgeX + edgeY * edgeY
  const alongEdge =
    ((vertex.x - edgeA.x) * edgeX + (vertex.y - edgeA.y) * edgeY) / edgeLengthSquared
  const footX = edgeA.x + alongEdge * edgeX
  const footY = edgeA.y + alongEdge * edgeY
  const gradient = context.createLinearGradient(footX, footY, vertex.x, vertex.y)
  // Keep the RGB endpoints equal. Whichever interpolation space the host
  // uses, alpha alone becomes the barycentric weight; transparent black
  // would darken on implementations that interpolate unpremultiplied RGB.
  gradient.addColorStop(0, triangleMeshColorCss(color, 0))
  gradient.addColorStop(1, triangleMeshColorCss(color))
  return gradient
}

function fillColoredTriangle(
  context: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  colors: readonly [
    { r: number; g: number; b: number; a?: number },
    { r: number; g: number; b: number; a?: number },
    { r: number; g: number; b: number; a?: number },
  ],
) {
  if ((b.x - a.x) * (c.y - a.y) === (b.y - a.y) * (c.x - a.x)) return
  const left = Math.min(a.x, b.x, c.x)
  const top = Math.min(a.y, b.y, c.y)
  const width = Math.max(a.x, b.x, c.x) - left
  const height = Math.max(a.y, b.y, c.y) - top
  if (width === 0 || height === 0) return

  context.save()
  trianglePath(context, a, b, c)
  context.clip()
  context.globalCompositeOperation = 'destination-out'
  context.fillStyle = 'black'
  context.fillRect(left, top, width, height)
  context.globalCompositeOperation = 'lighter'
  const contributions = [
    vertexContribution(context, a, b, c, colors[0]),
    vertexContribution(context, b, c, a, colors[1]),
    vertexContribution(context, c, a, b, colors[2]),
  ]
  for (const contribution of contributions) {
    context.fillStyle = contribution
    context.fillRect(left, top, width, height)
  }
  context.restore()
}

function imageDimensions(image: CanvasImageSource): { width: number; height: number } | undefined {
  const value = image as unknown as {
    naturalHeight?: number
    naturalWidth?: number
    videoHeight?: number
    videoWidth?: number
    height?: number
    width?: number
  }
  const width = value.naturalWidth || value.videoWidth || value.width
  const height = value.naturalHeight || value.videoHeight || value.height
  return width && height && width > 0 && height > 0 ? { width, height } : undefined
}

function fillTexturedTriangle(
  context: CanvasRenderingContext2D,
  vertices: readonly [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }],
  coordinates: readonly [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
  ],
  image: CanvasImageSource,
  filter: 'linear' | 'nearest',
  wrapX: CanvasTextureWrap,
  wrapY: CanvasTextureWrap,
  color: { r: number; g: number; b: number },
) {
  const drawable =
    color.r === 1 && color.g === 1 && color.b === 1 ? image : softwareModulatedTexture(image, color)
  if (!drawable) return
  const dimensions = imageDimensions(drawable)
  if (!dimensions) return
  const [a, b, c] = vertices
  const [ta, tb, tc] = coordinates.map(({ x, y }) => ({
    x: x * dimensions.width,
    y: y * dimensions.height,
  })) as [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }]
  const denominator = ta.x * (tb.y - tc.y) + tb.x * (tc.y - ta.y) + tc.x * (ta.y - tb.y)
  if (denominator === 0) return
  const x = [a.x, b.x, c.x]
  const y = [a.y, b.y, c.y]
  const u = [ta.x, tb.x, tc.x]
  const v = [ta.y, tb.y, tc.y]
  const affine = (values: number[]) => ({
    first:
      ((values[0] ?? 0) * (v[1]! - v[2]!) +
        (values[1] ?? 0) * (v[2]! - v[0]!) +
        (values[2] ?? 0) * (v[0]! - v[1]!)) /
      denominator,
    second:
      ((values[0] ?? 0) * (u[2]! - u[1]!) +
        (values[1] ?? 0) * (u[0]! - u[2]!) +
        (values[2] ?? 0) * (u[1]! - u[0]!)) /
      denominator,
    offset:
      ((values[0] ?? 0) * (u[1]! * v[2]! - u[2]! * v[1]!) +
        (values[1] ?? 0) * (u[2]! * v[0]! - u[0]! * v[2]!) +
        (values[2] ?? 0) * (u[0]! * v[1]! - u[1]! * v[0]!)) /
      denominator,
  })
  const horizontal = affine(x)
  const vertical = affine(y)

  context.save()
  trianglePath(context, a, b, c)
  context.clip()
  context.imageSmoothingEnabled = filter === 'linear'
  context.transform(
    horizontal.first,
    vertical.first,
    horizontal.second,
    vertical.second,
    horizontal.offset,
    vertical.offset,
  )
  if (wrapX !== 'clamp' || wrapY !== 'clamp') {
    const repetition = wrapX !== 'clamp' ? (wrapY !== 'clamp' ? 'repeat' : 'repeat-x') : 'repeat-y'
    const tile = mirroredTexture(drawable, wrapX, wrapY)
    const pattern = tile ? context.createPattern(tile, repetition) : null
    if (pattern) {
      context.fillStyle = pattern
      trianglePath(context, ta, tb, tc)
      context.fill()
    }
  } else {
    context.drawImage(drawable, 0, 0, dimensions.width, dimensions.height)
  }
  context.restore()
}

function drawNode(
  context: CanvasRenderingContext2D,
  node: CanvasSceneNode,
  textureImage?: CanvasTextureImage,
) {
  context.save()
  try {
    switch (node.kind) {
      case 'group':
        context.globalAlpha *= node.props.opacity ?? 1
        if (node.props.blendMode) {
          context.globalCompositeOperation = canvas2DBlendMode(node.props.blendMode)
        }
        if (node.props.blur !== undefined) {
          context.filter = node.props.blur > 0 ? `blur(${node.props.blur}px)` : 'none'
        }
        applyTransform(context, node.props.transform)
        drawWithShadows(context, node.props, () => {
          for (const child of node.children) drawNode(context, child, textureImage)
        })
        return
      case 'clip':
        pathForClip(context, node.props)
        for (const child of node.children) drawNode(context, child, textureImage)
        return
      case 'rect': {
        applyPaint(context, node.props)
        context.beginPath()
        context.rect(node.props.x ?? 0, node.props.y ?? 0, node.props.width, node.props.height)
        drawWithShadows(context, node.props, () => paints(node.props, context))
        return
      }
      case 'rounded-rect': {
        applyPaint(context, node.props)
        context.beginPath()
        const roundRect = (context as Partial<CanvasRenderingContext2D>).roundRect
        if (typeof roundRect === 'function') {
          roundRect.call(
            context,
            node.props.x ?? 0,
            node.props.y ?? 0,
            node.props.width,
            node.props.height,
            node.props.radius,
          )
        } else {
          // Older embedded WebViews get a correct shape, not a hard failure.
          const x = node.props.x ?? 0
          const y = node.props.y ?? 0
          const radius = Math.min(node.props.radius, node.props.width / 2, node.props.height / 2)
          context.moveTo(x + radius, y)
          context.arcTo(
            x + node.props.width,
            y,
            x + node.props.width,
            y + node.props.height,
            radius,
          )
          context.arcTo(
            x + node.props.width,
            y + node.props.height,
            x,
            y + node.props.height,
            radius,
          )
          context.arcTo(x, y + node.props.height, x, y, radius)
          context.arcTo(x, y, x + node.props.width, y, radius)
          context.closePath()
        }
        drawWithShadows(context, node.props, () => paints(node.props, context))
        return
      }
      case 'circle':
        applyPaint(context, node.props)
        context.beginPath()
        context.arc(node.props.cx, node.props.cy, node.props.radius, 0, Math.PI * 2)
        drawWithShadows(context, node.props, () => paints(node.props, context))
        return
      case 'ellipse':
        applyPaint(context, node.props)
        context.beginPath()
        context.ellipse(
          node.props.cx,
          node.props.cy,
          node.props.radiusX,
          node.props.radiusY,
          0,
          0,
          Math.PI * 2,
        )
        drawWithShadows(context, node.props, () => paints(node.props, context))
        return
      case 'line':
        applyPaint(context, node.props)
        context.beginPath()
        context.moveTo(node.props.x1, node.props.y1)
        context.lineTo(node.props.x2, node.props.y2)
        // A line is stroke-only; `fill` is accepted as part of the common
        // paint contract but intentionally has no geometrical meaning here.
        if (node.props.stroke !== 'none' && (node.props.strokeWidth ?? 1) > 0) {
          drawWithShadows(context, node.props, () => context.stroke())
        }
        return
      case 'text': {
        // `textAlign` is set on the context rather than measured here:
        // that is the renderer aligning against its own metrics, which is
        // the only measurement that can agree with what it rasterises.
        // `textBaseline` is left alone -- alphabetic is its default and
        // is the anchor `TextProps` documents.
        context.font = cssFontShorthand(node.props)
        context.textAlign = node.props.textAlign ?? 'left'
        applyPaint(context, node.props)
        // Wrapped against this context, which is the one about to
        // rasterise the glyphs. The font is set above, so the widths the
        // breaker asks for are the widths it will draw with.
        const lines = textLines(node.props, (run) => context.measureText(run).width)
        const hasDecoration =
          node.props.textDecorationLine !== undefined && node.props.textDecorationLine !== 'none'
        drawWithShadows(context, node.props, () => {
          for (const line of lines) {
            if (paintFills(node.props)) context.fillText(line.text, node.props.x, line.y)
            if (paintStrokes(node.props)) context.strokeText(line.text, node.props.x, line.y)
            if (hasDecoration) {
              const segment = textDecorationSegment(
                node.props,
                line.y,
                context.measureText(line.text).width,
              )
              if (segment) {
                context.save()
                context.strokeStyle = segment.color
                context.lineWidth = segment.thickness
                if (segment.dash && typeof context.setLineDash === 'function') {
                  context.setLineDash([...segment.dash])
                }
                context.beginPath()
                context.moveTo(segment.x1, segment.y)
                context.lineTo(segment.x2, segment.y)
                context.stroke()
                context.restore()
              }
            }
          }
        })
        return
      }
      case 'path': {
        if (typeof Path2D === 'undefined') {
          throw new Error('This browser does not support Path2D, which Canvas.Path requires.')
        }
        applyPaint(context, node.props)
        const path = new Path2D(node.props.path)
        const hasFill =
          node.props.fill !== 'none' &&
          (node.props.fill !== undefined || node.props.stroke === undefined)
        const hasStroke = node.props.stroke !== undefined && node.props.stroke !== 'none'
        drawWithShadows(context, node.props, () => {
          if (hasFill) context.fill(path, node.props.fillRule)
          if (hasStroke) context.stroke(path)
        })
        return
      }
      case 'triangle-mesh': {
        const indices = triangleMeshIndices(node.props)
        if (indices.length === 0 || node.props.fill === 'none') return
        applyPaint(context, node.props)
        const texture = node.props.texture
        const image = texture ? textureImage?.(texture.source) : undefined
        if (texture && !image) return
        for (let offset = 0; offset < indices.length; offset += 3) {
          const a = node.props.vertices[indices[offset] as number]
          const b = node.props.vertices[indices[offset + 1] as number]
          const c = node.props.vertices[indices[offset + 2] as number]
          if (!a || !b || !c) continue
          if (texture && image) {
            const [wrapX, wrapY] = canvasMeshTextureWrap(texture)
            const color = canvasMeshTextureColor(texture)
            if (color === undefined) continue
            const textureA = triangleMeshTextureCoordinate(
              texture.coordinates[indices[offset] as number],
              wrapX,
              wrapY,
            )
            const textureB = triangleMeshTextureCoordinate(
              texture.coordinates[indices[offset + 1] as number],
              wrapX,
              wrapY,
            )
            const textureC = triangleMeshTextureCoordinate(
              texture.coordinates[indices[offset + 2] as number],
              wrapX,
              wrapY,
            )
            if (!textureA || !textureB || !textureC) continue
            fillTexturedTriangle(
              context,
              [a, b, c],
              [textureA, textureB, textureC],
              image,
              texture.filter ?? 'linear',
              wrapX,
              wrapY,
              color,
            )
          } else if (node.props.colors) {
            const colorA = triangleMeshColor(node.props.colors[indices[offset] as number])
            const colorB = triangleMeshColor(node.props.colors[indices[offset + 1] as number])
            const colorC = triangleMeshColor(node.props.colors[indices[offset + 2] as number])
            if (!colorA || !colorB || !colorC) continue
            fillColoredTriangle(context, a, b, c, [colorA, colorB, colorC])
          } else {
            trianglePath(context, a, b, c)
            context.fill()
          }
        }
        return
      }
      default:
        unhandledShape(node, 'the Canvas2D renderer')
    }
  } finally {
    context.restore()
  }
}

/** Draws one immutable scene snapshot. Exported for custom renderers and deterministic tests. */
export function renderCanvas2D(
  context: CanvasRenderingContext2D,
  scene: CanvasScene,
  viewport: CanvasViewport,
  textureImage?: CanvasTextureImage,
) {
  const pixelRatio = Math.max(1, viewport.pixelRatio || 1)
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, viewport.width * pixelRatio, viewport.height * pixelRatio)
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

  context.save()
  try {
    const viewBox = viewport.viewBox
    if (viewBox) {
      const [, , viewWidth, viewHeight] = viewBox
      if (viewWidth <= 0 || viewHeight <= 0) return
      const scaleX = viewport.width / viewWidth
      const scaleY = viewport.height / viewHeight
      if ((viewport.fit ?? 'contain') === 'stretch') {
        context.scale(scaleX, scaleY)
        context.translate(-viewBox[0], -viewBox[1])
      } else {
        const scale = Math.min(scaleX, scaleY)
        const offsetX = (viewport.width - viewWidth * scale) / 2
        const offsetY = (viewport.height - viewHeight * scale) / 2
        context.translate(offsetX, offsetY)
        context.scale(scale, scale)
        context.translate(-viewBox[0], -viewBox[1])
      }
    }
    for (const node of scene) drawNode(context, node, textureImage)
  } finally {
    context.restore()
  }
}
