import assert from 'node:assert/strict'
import test from 'node:test'
import { type HozoI18n, HozoI18nProvider } from '@hozo/core'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  AudioWaveform,
  applyTsvPaste,
  CodeDiff,
  DataGrid,
  ErrorFallback,
  formatAnnotationPosition,
  ImageAnnotator,
  NumberInput,
  PasswordInput,
  ResourceScheduler,
  SearchInput,
  TraceWaterfall,
} from './index.ts'

// Everything the caller passes is in capitals, and every translation is one character.
// What is left over in small letters is English nobody can translate.
const row = { N: 1, T: 'V', S: 'A', B: true }
const columns = [
  { key: 'N', header: 'N', type: 'number' },
  { key: 'T', header: 'T' },
  { key: 'S', header: 'S', type: 'select', options: ['A'] },
  { key: 'B', header: 'B', type: 'boolean' },
] as const
const span = (id: string, status: 'ok' | 'warn' | 'error' | 'running', parentId?: string) => ({
  id,
  parentId,
  label: 'L',
  startMs: 0,
  durationMs: 0,
  status,
  group: 'G',
})
const booking = (id: string, startMin: number) => ({
  id,
  resourceId: 'R',
  title: 'B',
  assignee: 'P',
  startMin,
  endMin: 600,
})
const resources = [{ id: 'R', name: 'R' }]
const pin = { id: 'P', kind: 'pin', label: 'P', x: 0.5, y: 0.5 } as const
const box = { id: 'Q', kind: 'rect', label: 'Q', x: 0, y: 0, width: 0.5, height: 0.5 } as const

const markers = (['accent', 'neutral', 'warn', 'danger'] as const).map((tone, at) => ({
  id: tone,
  timeMs: at,
  label: 'M',
  tone,
  note: at === 0 ? 'N' : undefined,
}))

const SCREENS: Record<string, ReactElement> = {
  'AudioWaveform with each marker': createElement(AudioWaveform, {
    peaks: [1],
    durationMs: 9000,
    defaultRange: { startMs: 0, endMs: 5000 },
    defaultMarkers: markers,
  }),
  'AudioWaveform with no marker': createElement(AudioWaveform, { peaks: [1], durationMs: 9000 }),
  'AudioWaveform with none': createElement(AudioWaveform, { peaks: [], durationMs: 0 }),
  'CodeDiff with two hunks': createElement(CodeDiff, {
    title: 'T',
    patch: '@@ -1 +1 @@\n-A\n+B\n@@ -9 +9 @@\n-A\n+B',
  }),
  'CodeDiff with none': createElement(CodeDiff, {}),
  'DataGrid that is edited': createElement(DataGrid, { title: 'T', columns, defaultRows: [row] }),
  'DataGrid with no rows': createElement(DataGrid, { columns, readOnly: true }),
  'TraceWaterfall with each status': createElement(TraceWaterfall, {
    title: 'T',
    spans: [span('1', 'ok'), span('2', 'warn', '1'), span('3', 'error'), span('4', 'running')],
    defaultSelectedId: '2',
  }),
  'TraceWaterfall with none': createElement(TraceWaterfall, { spans: [] }),
  'ResourceScheduler with a conflict': createElement(ResourceScheduler, {
    resources,
    bookings: [booking('1', 540), booking('2', 550)],
    defaultSelectedBookingId: '1',
  }),
  'ResourceScheduler with a slot chosen': createElement(ResourceScheduler, {
    resources,
    bookings: [booking('1', 540)],
    defaultSelectedSlot: { resourceId: 'R', startMin: 600, endMin: 660 },
  }),
  'ResourceScheduler with no slot left': createElement(ResourceScheduler, {
    resources,
    bookings: [booking('1', 540)],
    startMin: 540,
    endMin: 600,
  }),
  'ResourceScheduler with none': createElement(ResourceScheduler, { resources: [], bookings: [] }),
  'ImageAnnotator with a pin chosen': createElement(ImageAnnotator, {
    src: 'data:,',
    alt: 'A',
    title: 'T',
    defaultAnnotations: [pin, box],
    defaultSelectedId: 'P',
  }),
  'ImageAnnotator with a region chosen': createElement(ImageAnnotator, {
    src: 'data:,',
    alt: 'A',
    defaultAnnotations: [pin, box],
    defaultSelectedId: 'Q',
  }),
  'ImageAnnotator with none': createElement(ImageAnnotator, { src: 'data:,', alt: 'A' }),
  'NumberInput with bounds': createElement(NumberInput, {
    accessibilityLabel: 'Q',
    defaultValue: 2,
    min: 1,
    max: 5,
  }),
  PasswordInput: createElement(PasswordInput, { accessibilityLabel: 'P', defaultValue: 'S' }),
  'SearchInput with text': createElement(SearchInput, {
    accessibilityLabel: 'S',
    defaultValue: 'Q',
  }),
  ErrorFallback: createElement(ErrorFallback, {
    error: new Error('E'),
    reset: () => {},
  }),
}

/** What is read on the page: its text, and the attributes that are words. */
function words(html: string): string[] {
  const attributes = [...html.matchAll(/ (?:aria-label|placeholder|alt)="([^"]*)"/g)]
  const text = html
    .replace(/<style[^>]*>.*?<\/style>/gs, '')
    .split(/<[^>]*>/)
    .filter((part) => part.trim() !== '')
  return [...attributes.map((match) => match[1] ?? ''), ...text]
}

for (const [name, screen] of Object.entries(SCREENS)) {
  test(`${name}: every word comes from the project's translation`, () => {
    const value: HozoI18n = { translate: () => '訳' }
    const html = renderToStaticMarkup(createElement(HozoI18nProvider, { value }, screen))
    assert.ok(html.includes('訳'))
    // A unit is written the same in every language here.
    const left = words(html).filter((word) => /[a-z]/.test(word.replace(/\d ms\b/g, '')))
    assert.deepEqual(left, [])
  })
}

test('a translation gets the parameters and the English', () => {
  const asked = new Map<string, unknown>()
  const value = {
    translate(key: string, params: unknown, fallback: string) {
      asked.set(key, [params, fallback])
      return fallback
    },
  }
  const html = renderToStaticMarkup(
    createElement(
      HozoI18nProvider,
      { value },
      createElement(DataGrid, { title: 'Parts', columns, defaultRows: [row] }),
    ),
  )
  assert.match(html, /aria-label="Data grid: Parts"/)
  assert.deepEqual(asked.get('hozo.dataGrid.labelNamed'), [{ title: 'Parts' }, 'Data grid: Parts'])
  assert.deepEqual(asked.get('hozo.dataGrid.oneRow'), [{ count: 1 }, '1 row'])
})

test('an emptyMessage of the caller is used as it is', () => {
  const value: HozoI18n = { translate: () => '訳' }
  const html = renderToStaticMarkup(
    createElement(
      HozoI18nProvider,
      { value },
      createElement(TraceWaterfall, { spans: [], emptyMessage: 'Quiet' }),
    ),
  )
  assert.match(html, />Quiet</)
})

test('the pure helpers speak English unless told otherwise', () => {
  assert.equal(formatAnnotationPosition(pin), 'Pin at 50% across, 50% down')
  assert.equal(
    formatAnnotationPosition(pin, (key, params) => `${key} ${JSON.stringify(params)}`),
    'hozo.imageAnnotator.pinAt {"x":50,"y":50}',
  )
  const { errors } = applyTsvPaste([row], columns, { row: 0, col: 0 }, 'no', (key) => key)
  assert.deepEqual(errors, ['hozo.dataGrid.refusedCell'])
})
