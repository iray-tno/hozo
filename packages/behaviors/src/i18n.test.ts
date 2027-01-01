import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  englishHozoMessage,
  englishHozoMessagesFrom,
  fromI18next,
  fromReactIntl,
  type HozoI18n,
  HozoI18nProvider,
  type HozoMessageParams,
  useHozoI18n,
  useHozoMessage,
} from './i18n.ts'
import { hozoMessages, toI18nextMessages } from './messages/all.ts'
import type { HozoBaseMessageKey } from './messages/base.ts'
import { hozoDataGridMessages } from './messages/data-grid.ts'

/** Renders one resolved message, under a provider if one is given. */
function resolve(
  key: HozoBaseMessageKey,
  options: { value?: HozoI18n; params?: HozoMessageParams; explicit?: string } = {},
) {
  function Probe() {
    const message = useHozoMessage()
    return createElement('output', null, message(key, options.params, options.explicit))
  }
  const probe = createElement(Probe)
  const tree = options.value
    ? createElement(HozoI18nProvider, { value: options.value }, probe)
    : probe
  return renderToStaticMarkup(tree).replace(/^<output>|<\/output>$/g, '')
}

test('without a provider a string is Hozo’s English, with its parameters filled in', () => {
  assert.equal(resolve('hozo.calendar.previousMonth'), 'Previous month')
  assert.equal(
    resolve('hozo.textArea.remaining', { params: { remaining: 12, maxLength: 200 } }),
    '12 of 200 characters left',
  )
})

test('the provider translates, and is handed the English as its fallback', () => {
  const seen: unknown[] = []
  const value: HozoI18n = {
    translate: (key, params, fallback) => {
      seen.push([key, params, fallback])
      return key === 'hozo.calendar.previousMonth' ? '前の月' : fallback
    },
  }
  assert.equal(resolve('hozo.calendar.previousMonth', { value }), '前の月')
  assert.equal(
    resolve('hozo.textArea.remaining', { value, params: { remaining: 3, maxLength: 10 } }),
    '3 of 10 characters left',
  )
  assert.deepEqual(seen[1], [
    'hozo.textArea.remaining',
    { remaining: 3, maxLength: 10 },
    '3 of 10 characters left',
  ])
})

test('a component’s own prop wins over the provider', () => {
  const value: HozoI18n = { translate: () => 'translated' }
  assert.equal(resolve('hozo.calendar.previousMonth', { value, explicit: 'Earlier' }), 'Earlier')
})

test('the i18next adapter passes the English as defaultValue, and reads locale and direction', () => {
  const calls: unknown[] = []
  const i18n = fromI18next({
    language: 'ar',
    dir: (language) => (language === 'ar' ? 'rtl' : 'ltr'),
    t: (key, options) => {
      calls.push([key, options])
      return 'ترجمة'
    },
  })
  assert.equal(i18n.locale, 'ar')
  assert.equal(i18n.dir, 'rtl')
  assert.equal(i18n.translate?.('hozo.nativeSelect.cancel', {}, 'Cancel'), 'ترجمة')
  assert.deepEqual(calls[0], ['hozo.nativeSelect.cancel', { defaultValue: 'Cancel' }])
})

test('the react-intl adapter uses the key as the id and the English as defaultMessage', () => {
  const calls: unknown[] = []
  const i18n = fromReactIntl({
    locale: 'ja-JP',
    formatMessage: (descriptor, values) => {
      calls.push([descriptor, values])
      return 'キャンセル'
    },
  })
  assert.equal(i18n.locale, 'ja-JP')
  assert.equal(i18n.translate?.('hozo.nativeSelect.cancel', {}, 'Cancel'), 'キャンセル')
  assert.deepEqual(calls[0], [{ id: 'hozo.nativeSelect.cancel', defaultMessage: 'Cancel' }, {}])
})

test('every key is namespaced under hozo., so a project catalogue can hold them beside its own', () => {
  for (const key of Object.keys(hozoMessages))
    assert.match(key, /^hozo\.[a-zA-Z][a-zA-Z0-9]*\.[a-zA-Z]+$/)
})

test('without a provider the context is empty rather than missing', () => {
  function Probe() {
    return createElement('output', null, JSON.stringify(useHozoI18n()))
  }
  assert.equal(renderToStaticMarkup(createElement(Probe)), '<output>{}</output>')
})

test('fromReactIntl escapes ICU syntax characters in pre-interpolated fallbacks', () => {
  const calls: Array<[{ id: string; defaultMessage?: string }, Record<string, string | number>?]> =
    []
  const i18n = fromReactIntl({
    locale: 'en-US',
    formatMessage: (descriptor, values) => {
      calls.push([descriptor, values])
      return descriptor.defaultMessage ?? descriptor.id
    },
  })

  resolve('hozo.fileDropzone.tooLarge', {
    value: i18n,
    params: { name: "O'Brien's {draft} #1.pdf", size: '12 MB', limit: '5 MB' },
  })
  assert.deepEqual(calls[0], [
    {
      id: 'hozo.fileDropzone.tooLarge',
      defaultMessage: "O''Brien''s '{'draft'}' '#'1.pdf is too large: 12 MB, and the limit is 5 MB",
    },
    { name: "O'Brien's {draft} #1.pdf", size: '12 MB', limit: '5 MB' },
  ])
})

test('toI18nextMessages converts single-brace placeholders to i18next double-brace syntax', () => {
  const seeded = toI18nextMessages()
  assert.equal(seeded['hozo.calendar.previousMonth'], 'Previous month')
  assert.equal(seeded['hozo.textArea.remaining'], '{{remaining}} of {{maxLength}} characters left')
  assert.equal(
    seeded['hozo.fileDropzone.tooLarge'],
    '{{name}} is too large: {{size}}, and the limit is {{limit}}',
  )

  // Already double-braced custom templates are left untouched.
  const custom = toI18nextMessages({ a: '{{count}} items', b: '{count} items' })
  assert.equal(custom.a, '{{count}} items')
  assert.equal(custom.b, '{{count}} items')
})

test('Hozo’s English can be asked for outside React, for helpers that take a resolver', () => {
  assert.equal(englishHozoMessage('hozo.badge.overflow', { max: 9 }), 'more than 9')
  const grid = englishHozoMessagesFrom(hozoDataGridMessages)
  assert.equal(grid('hozo.dataGrid.rows', { count: 3 }), '3 rows')
  assert.equal(grid('hozo.dataGrid.undo'), 'Undo')
})

test('a component that brings its own words is translated through the same provider', () => {
  function Probe() {
    const message = useHozoMessage(hozoDataGridMessages)
    return createElement('output', null, message('hozo.dataGrid.rows', { count: 3 }))
  }
  assert.equal(renderToStaticMarkup(createElement(Probe)), '<output>3 rows</output>')
  const value: HozoI18n = { translate: (key, params) => `${key} ${params.count}` }
  const tree = createElement(HozoI18nProvider, { value }, createElement(Probe))
  assert.equal(renderToStaticMarkup(tree), '<output>hozo.dataGrid.rows 3</output>')
})

test('the catalogue a project seeds from has the words of every file, once', async () => {
  const files = readdirSync(new URL('./messages/', import.meta.url)).filter(
    (file) => /\.[jt]s$/.test(file) && !/^all\.|\.d\.ts$/.test(file),
  )
  const keys: string[] = []
  for (const file of files)
    for (const table of Object.values(await import(`./messages/${file}`)))
      keys.push(...Object.keys(table as object))
  assert.ok(files.length > 1)
  assert.deepEqual(keys.sort(), Object.keys(hozoMessages).sort())
})
