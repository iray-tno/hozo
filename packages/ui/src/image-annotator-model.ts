/**
 * Pure normalized (0..1) image annotation geometry model for `ImageAnnotator` (#3178).
 *
 * Storing pins and rectangles in normalized image coordinates keeps overlays
 * aligned across aspect-ratio resizing on Web, iOS, and Android, and enables
 * pointer-free keyboard nudging and readable screen-reader descriptions.
 */

import {
  englishHozoMessagesFrom,
  type HozoMessageResolver,
  hozoImageAnnotatorMessages,
} from '@hozo/core'

const english = englishHozoMessagesFrom(hozoImageAnnotatorMessages)

export type ImageAnnotationTone = 'accent' | 'danger' | 'neutral'

export interface ImageAnnotationBase {
  id: string
  label: string
  note?: string
  tone?: ImageAnnotationTone
}

export interface ImageAnnotationPin extends ImageAnnotationBase {
  kind: 'pin'
  /** Normalized horizontal coordinate in [0, 1]. */
  x: number
  /** Normalized vertical coordinate in [0, 1]. */
  y: number
}

export interface ImageAnnotationRect extends ImageAnnotationBase {
  kind: 'rect'
  /** Normalized top-left horizontal coordinate in [0, 1]. */
  x: number
  /** Normalized top-left vertical coordinate in [0, 1]. */
  y: number
  /** Normalized width in (0, 1 - x]. */
  width: number
  /** Normalized height in (0, 1 - y]. */
  height: number
}

export type ImageAnnotation = ImageAnnotationPin | ImageAnnotationRect

export interface NormalizedPoint {
  x: number
  y: number
}

export interface NormalizedRect {
  x: number
  y: number
  width: number
  height: number
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

/** Clamps a number to [0, 1], treating NaN/non-finite inputs as 0. */
export function clampNormalized(value: number): number {
  if (!Number.isFinite(value)) return 0
  return round4(Math.min(Math.max(value, 0), 1))
}

/** Clamps a normalized 2D point into [0, 1] x [0, 1]. */
export function clampPoint(x: number, y: number): NormalizedPoint {
  return { x: clampNormalized(x), y: clampNormalized(y) }
}

/** Clamps a normalized rectangle inside [0, 1] x [0, 1] with a minimum size floor. */
export function clampRect(rect: NormalizedRect, minSize = 0.04): NormalizedRect {
  const floor = Math.min(Math.max(minSize, 0.01), 1)
  const width = round4(
    Math.min(Math.max(Number.isFinite(rect.width) ? rect.width : floor, floor), 1),
  )
  const height = round4(
    Math.min(Math.max(Number.isFinite(rect.height) ? rect.height : floor, floor), 1),
  )
  const x = round4(Math.min(Math.max(Number.isFinite(rect.x) ? rect.x : 0, 0), 1 - width))
  const y = round4(Math.min(Math.max(Number.isFinite(rect.y) ? rect.y : 0, 0), 1 - height))
  return { x, y, width, height }
}

/** Converts pixel coordinates inside a rendered container into normalized [0, 1] coordinates. */
export function pixelToNormalized(
  px: number,
  py: number,
  containerWidth: number,
  containerHeight: number,
): NormalizedPoint {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return { x: 0, y: 0 }
  if (!Number.isFinite(containerHeight) || containerHeight <= 0) return { x: 0, y: 0 }
  return clampPoint(px / containerWidth, py / containerHeight)
}

/** Builds a normalized rectangle from any two opposite normalized corner points. */
export function rectFromPoints(
  start: NormalizedPoint,
  end: NormalizedPoint,
  minSize = 0.04,
): NormalizedRect {
  const s = clampPoint(start.x, start.y)
  const e = clampPoint(end.x, end.y)
  const x = Math.min(s.x, e.x)
  const y = Math.min(s.y, e.y)
  const width = Math.abs(e.x - s.x)
  const height = Math.abs(e.y - s.y)
  return clampRect({ x, y, width, height }, minSize)
}

/** Nudges a pin or rectangle by normalized deltas `(dx, dy)` while staying within [0, 1]. */
export function nudgeAnnotation(
  annotation: ImageAnnotation,
  dx: number,
  dy: number,
): ImageAnnotation {
  if (annotation.kind === 'pin') {
    const next = clampPoint(annotation.x + dx, annotation.y + dy)
    return { ...annotation, x: next.x, y: next.y }
  }
  const next = clampRect({
    x: annotation.x + dx,
    y: annotation.y + dy,
    width: annotation.width,
    height: annotation.height,
  })
  // Moving keeps the size, also of a region smaller than one added here can be.
  if (next.width !== annotation.width || next.height !== annotation.height) {
    const { width, height } = annotation
    return {
      ...annotation,
      x: round4(Math.min(clampNormalized(annotation.x + dx), Math.max(0, 1 - width))),
      y: round4(Math.min(clampNormalized(annotation.y + dy), Math.max(0, 1 - height))),
    }
  }
  return { ...annotation, ...next }
}

/** Moves a pin, or the middle of a region, to a point of the image, as far as it stays inside. */
export function placeAnnotation(
  annotation: ImageAnnotation,
  point: NormalizedPoint,
): ImageAnnotation {
  const { x, y } = clampPoint(point.x, point.y)
  const width = annotation.kind === 'rect' ? annotation.width : 0
  const height = annotation.kind === 'rect' ? annotation.height : 0
  return nudgeAnnotation(annotation, x - width / 2 - annotation.x, y - height / 2 - annotation.y)
}

/** Resizes a region from its top left corner, which stays where it is. */
export function resizeAnnotation(
  annotation: ImageAnnotationRect,
  dWidth: number,
  dHeight: number,
  minSize = 0.04,
): ImageAnnotationRect {
  // One that is already smaller is left so, not enlarged by asking for less.
  const size = (now: number, by: number, room: number) =>
    round4(Math.min(Math.max(now + by, Math.min(minSize, now)), Math.max(now, room)))
  return {
    ...annotation,
    width: size(annotation.width, dWidth, 1 - annotation.x),
    height: size(annotation.height, dHeight, 1 - annotation.y),
  }
}

/** An annotation's position in words and percentages, for screen readers. */
export function formatAnnotationPosition(
  annotation: ImageAnnotation,
  say: HozoMessageResolver<keyof typeof hozoImageAnnotatorMessages> = english,
): string {
  const pct = (n: number) => Math.round(clampNormalized(n) * 100)
  if (annotation.kind === 'pin') {
    return say('hozo.imageAnnotator.pinAt', { x: pct(annotation.x), y: pct(annotation.y) })
  }
  const endX = clampNormalized(annotation.x + annotation.width)
  const endY = clampNormalized(annotation.y + annotation.height)
  return say('hozo.imageAnnotator.regionAt', {
    x: pct(annotation.x),
    y: pct(annotation.y),
    endX: pct(endX),
    endY: pct(endY),
  })
}
