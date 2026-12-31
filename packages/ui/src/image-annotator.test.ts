import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  clampNormalized,
  clampPoint,
  clampRect,
  formatAnnotationPosition,
  type ImageAnnotation,
  ImageAnnotator,
  nudgeAnnotation,
  pixelToNormalized,
  placeAnnotation,
  rectFromPoints,
  resizeAnnotation,
} from './index.ts'

const SAMPLE_ANNOTATIONS: ImageAnnotation[] = [
  {
    id: 'a1',
    kind: 'pin',
    x: 0.25,
    y: 0.4,
    label: 'North door clearance',
    note: 'Verify 900mm swing clearance.',
    tone: 'accent',
  },
  {
    id: 'a2',
    kind: 'rect',
    x: 0.55,
    y: 0.2,
    width: 0.3,
    height: 0.35,
    label: 'Electrical panel zone',
    note: 'Keep unobstructed.',
    tone: 'danger',
  },
]

test('normalized geometry helpers clamp points, rects, pixel conversions, and nudges', () => {
  assert.equal(clampNormalized(-0.5), 0)
  assert.equal(clampNormalized(1.8), 1)
  assert.equal(clampNormalized(Number.NaN), 0)
  assert.deepEqual(clampPoint(0.25, 1.4), { x: 0.25, y: 1 })
  assert.deepEqual(clampRect({ x: 0.9, y: 0.9, width: 0.3, height: 0.2 }), {
    x: 0.7,
    y: 0.8,
    width: 0.3,
    height: 0.2,
  })
  assert.deepEqual(pixelToNormalized(200, 100, 400, 200), { x: 0.5, y: 0.5 })
  assert.deepEqual(rectFromPoints({ x: 0.6, y: 0.5 }, { x: 0.2, y: 0.1 }), {
    x: 0.2,
    y: 0.1,
    width: 0.4,
    height: 0.4,
  })

  const movedPin = nudgeAnnotation(SAMPLE_ANNOTATIONS[0]!, -0.5, 0.1)
  assert.equal(movedPin.x, 0)
  assert.equal(movedPin.y, 0.5)
  const movedRect = nudgeAnnotation(SAMPLE_ANNOTATIONS[1]!, 0.5, 0)
  assert.equal(movedRect.x, 0.7)
})

test('formatAnnotationPosition produces readable percentages for pins and regions', () => {
  assert.equal(formatAnnotationPosition(SAMPLE_ANNOTATIONS[0]!), 'Pin at 25% across, 40% down')
  assert.equal(formatAnnotationPosition(SAMPLE_ANNOTATIONS[1]!), 'Region from 55%, 20% to 85%, 55%')
})

test('ImageAnnotator renders image, overlays, synchronized list, and selected editor', () => {
  const html = renderToStaticMarkup(
    createElement(ImageAnnotator, {
      title: 'Floor plan — Level 2',
      src: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"></svg>',
      alt: 'Level 2 floor plan',
      defaultAnnotations: SAMPLE_ANNOTATIONS,
      defaultSelectedId: 'a1',
      className: 'CUSTOM_ANNOTATOR',
    }),
  )
  assert.match(html, /aria-label="Image annotator: Floor plan — Level 2"/)
  assert.match(html, /\bCUSTOM_ANNOTATOR\b/)
  assert.match(html, /2 annotations/)
  assert.match(html, /North door clearance/)
  assert.match(html, /Electrical panel zone/)
  assert.match(html, /Pin at 25% across, 40% down/)
  assert.match(html, /Region from 55%, 20% to 85%, 55%/)
  assert.match(html, /Editing: North door clearance/)
  assert.match(html, /Move left/)
})

test('ImageAnnotator hides editing controls in readOnly mode', () => {
  const html = renderToStaticMarkup(
    createElement(ImageAnnotator, {
      src: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      alt: 'Inspection photo',
      defaultAnnotations: SAMPLE_ANNOTATIONS,
      defaultSelectedId: 'a1',
      readOnly: true,
    }),
  )
  assert.doesNotMatch(html, /Add pin/)
  assert.doesNotMatch(html, /Editing: North door clearance/)
})

test('moving a region keeps its size, also one smaller than those added here', () => {
  const small: ImageAnnotation = {
    id: 'r',
    kind: 'rect',
    label: 'r',
    x: 0.95,
    y: 0.5,
    width: 0.02,
    height: 0.02,
  }
  assert.deepEqual(nudgeAnnotation(small, 0.05, -0.05), { ...small, x: 0.98, y: 0.45 })
})

test('the image is stretched to its frame on every platform, so a marker stays on its part of it', () => {
  // React Native crops when nothing is said.
  const html = renderToStaticMarkup(createElement(ImageAnnotator, { src: 'a.png', alt: 'Plan' }))
  assert.match(html, /<img[^>]*\bobject-fill\b/)
})

test('placing puts a pin on the point and a region around it, inside the image', () => {
  const pin: ImageAnnotation = { id: 'p', kind: 'pin', label: 'p', x: 0.1, y: 0.1 }
  const region = { id: 'r', kind: 'rect', label: 'r', x: 0, y: 0, width: 0.2, height: 0.4 } as const
  assert.deepEqual(placeAnnotation(pin, { x: 0.7, y: 1.3 }), { ...pin, x: 0.7, y: 1 })
  assert.deepEqual(placeAnnotation(region, { x: 0.5, y: 0.5 }), { ...region, x: 0.4, y: 0.3 })
  assert.deepEqual(placeAnnotation(region, { x: 1, y: 0 }), { ...region, x: 0.8, y: 0 })
})

test('resizing keeps the top left corner, stays inside, and has a smallest size', () => {
  const region = {
    id: 'r',
    kind: 'rect',
    label: 'r',
    x: 0.7,
    y: 0.2,
    width: 0.2,
    height: 0.06,
  } as const
  assert.deepEqual(resizeAnnotation(region, 0.05, 0), { ...region, width: 0.25 })
  assert.deepEqual(resizeAnnotation(region, 0.5, -0.05), { ...region, width: 0.3, height: 0.04 })
  const tiny = { ...region, width: 0.02 }
  assert.equal(resizeAnnotation(tiny, -0.05, 0).width, 0.02)
})
