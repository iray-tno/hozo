// biome-ignore-all lint/suspicious/noTemplateCurlyInString: `${...}` is the syntax under test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { z } from 'zod'
import { createA2uiBasicFunctions } from '../dist/basic-functions.js'
import { createA2uiStore, defineA2uiCatalog, defineA2uiComponent } from '../dist/index.js'
import { exportCatalogJsonSchema, hozoUiSchemaCatalog } from '../dist/schemas.js'
import { isAllowedUrl } from '../dist/url-policy.js'

const ActionTarget = z.object({ text: z.unknown().optional(), action: z.unknown().optional() })
const component = defineA2uiComponent({
  name: 'Text',
  schema: ActionTarget.strict(),
  presenter: () => null,
})

function run(
  text: unknown,
  dataModel: Record<string, unknown> = {},
  action?: Record<string, unknown>,
) {
  const opened: string[] = []
  const basic = defineA2uiCatalog({
    id: 'basic',
    components: [component],
    functions: createA2uiBasicFunctions({ locale: 'en-US', openUrl: (url) => opened.push(url) }),
  })
  const hozo = defineA2uiCatalog({ id: 'hozo', components: [component] })
  const reported: string[] = []
  const store = createA2uiStore({
    catalogs: [basic, hozo],
    onError: ({ error }) => reported.push(`${error.code} ${error.path} ${error.message}`),
  })
  store.processMessage({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      catalogId: 'basic',
      components: [{ id: 'root', component: 'Text', text, ...(action ? { action } : {}) }],
      dataModel,
    },
  })
  const surface = store.getSurface('s')
  const root = surface?.components.get('root')
  const value = surface && root ? store.resolveProps(surface, root, '/').text : undefined
  if (root && action) store.dispatchAction('s', 'root', action as never, '/')
  return { value, reported, opened }
}

const call = (name: string, args: Record<string, unknown>) => ({ '@call': name, args })
const format = (value: string, dataModel?: Record<string, unknown>) =>
  run(call('formatString', { value }), dataModel).value

test('formatString fills paths, literals and nested calls', () => {
  const data = { user: { name: 'Aki' }, count: 1200, date: '2026-12-22T14:05:00Z' }
  assert.equal(format('Hi ${/user/name}, ${true}${null} \\${x}', data), 'Hi Aki, true ${x}')
  assert.equal(
    format(
      "${formatNumber(value: ${/count})} ${pluralize(value: /count, one: 'item', other: 'items')}",
      data,
    ),
    '1,200 items',
  )
  assert.equal(format("On ${formatDate(value: ${/date}, format: 'MMM d')}", data), 'On Dec 22')
  assert.equal(format('Missing: ${/nope}'), 'Missing: ')
})

test('a template that cannot run is refused with the message, not while drawing', () => {
  for (const [value, reason] of [
    ['Hello ${/open', 'Unclosed interpolation'],
    ['${nope()}', 'Unknown function "nope"'],
    ['${not(value: nope())}', 'Unknown function "nope"'],
    ["${openUrl(url: 'https://example.com')}", 'can only run from an action'],
    ['${formatNumber()}', 'Invalid arguments for "formatNumber"'],
  ] as const) {
    const { reported } = run(call('formatString', { value }))
    assert.match(reported[0] ?? '', /^VALIDATION_FAILED \/components\/0\/text /)
    assert.ok(reported[0]?.includes(reason), reported[0])
  }
})

test('a template that arrives as data cannot open a link or stop the screen', () => {
  const bound = call('formatString', { value: { '@path': '/typed' } })
  const link = run(bound, { typed: "a${openUrl(url: 'https://example.com')}b" })
  assert.deepEqual([link.value, link.opened], ['ab', []])
  assert.equal(run(bound, { typed: 'half ${typed' }).value, 'half ${typed')
})

test('dates keep the time they were written with, and impossible ones are empty', () => {
  const date = (value: unknown, pattern: string) =>
    run(call('formatDate', { value, format: pattern })).value
  assert.equal(
    date('2026-09-04T23:30:00-05:00', "EEEE, MMMM d, yyyy 'at' h:mm a"),
    'Friday, September 4, 2026 at 11:30 PM',
  )
  assert.equal(date('2026-09-04T23:30:00-05:00', 'ISO'), '2026-09-05T04:30:00.000Z')
  assert.equal(date('2026-09-04', 'yy/M/dd HH:mm:ss'), '26/9/04 00:00:00')
  assert.equal(date('2026-02-30', 'yyyy'), '')
  assert.equal(date(undefined, 'yyyy'), '')
})

test('numbers are formatted from decimal text and empty for anything else', () => {
  assert.equal(run(call('formatCurrency', { value: 1234.5, currency: 'USD' })).value, '$1,234.50')
  const bound = call('formatNumber', { value: { '@path': '/n' }, decimals: 1 })
  assert.equal(run(bound, { n: '12.34' }).value, '12.3')
  for (const n of ['', 'abc', '0x10', '1_000', 'Infinity', null])
    assert.equal(run(bound, { n }).value, '')
  assert.equal(run(call('formatCurrency', { value: 1, currency: 'nope' })).value, '')
})

test('regex refuses patterns that could freeze the app', () => {
  const problem = (pattern: string) =>
    run(call('regex', { value: 'a', pattern })).reported[0]?.split('Pattern refused: ')[1]
  assert.equal(problem('(a+)+$'), 'NESTED_QUANTIFIER')
  assert.equal(problem('((a|ab))*c'), 'OVERLAPPING_ALTERNATION')
  assert.equal(problem('\\d+\\s*\\d+'), 'ADJACENT_OVERLAP')
  assert.equal(problem('(?<=a)b'), 'UNSUPPORTED_SYNTAX')
  assert.equal(problem('[a('), 'INVALID_PATTERN')
  for (const pattern of [
    '^[a-z]+@[a-z]+\\.com$',
    '^(?=.*\\d).{8,}$',
    '^\\d{3}-\\d{4}$',
    '[^\\]]+x',
  ])
    assert.equal(problem(pattern), undefined, pattern)
})

test('openUrl runs from an action, and only for links that may be opened', () => {
  const open = (url: unknown) =>
    run('Go', { url: 'https://example.com/a' }, { functionCall: call('openUrl', { url }) })
  assert.deepEqual(open({ '@path': '/url' }).opened, ['https://example.com/a'])
  const blocked = open('javascript:alert(1)')
  assert.deepEqual(blocked.opened, [])
  assert.deepEqual(blocked.reported, [
    'URL_BLOCKED /components/root/action/functionCall openUrl refused a URL that is not allowed.',
  ])
  assert.match(
    run(call('openUrl', { url: 'https://example.com' })).reported[0] ?? '',
    /can only run from an action/,
  )
})

test('the URL policy refuses what a browser would read as another place', () => {
  for (const url of [
    'https://good.example@evil.example/',
    'https:evil.example',
    '//evil.example/a.png',
    'https://127.1/',
    'java\tscript:alert(1)',
    'https://a.example\\@evil.example/',
    'https://[:::1]/',
    'https://faß.de/',
    'data:image/svg+xml,<svg/>',
    'file:///etc/passwd',
  ]) {
    assert.equal(isAllowedUrl(url, 'media'), false, url)
    assert.equal(isAllowedUrl(url, 'navigation'), false, url)
  }
  assert.equal(isAllowedUrl('https://[::1]:8080/a', 'navigation'), true)
  assert.equal(isAllowedUrl('images/a.png', 'media'), true)
  assert.equal(isAllowedUrl('images/a.png', 'navigation'), false)
  assert.equal(isAllowedUrl('data:image/png;base64,AA==', 'media'), true)
})

test('each catalog has its own functions, and a call can name another catalog', () => {
  const hozo = call('formatString', { template: 'Hi {n}', values: { n: 'Aki' } })
  assert.match(run(hozo).reported[0] ?? '', /Invalid arguments for "formatString"/)
  assert.equal(run({ ...hozo, catalogId: 'hozo' }).value, 'Hi Aki')
  assert.match(run({ ...hozo, catalogId: 'gone' }).reported[0] ?? '', /"gone" is not registered/)
})

test('an exported schema names the functions of its own catalog', () => {
  const names = (functions?: ReturnType<typeof createA2uiBasicFunctions>) => {
    const schema = exportCatalogJsonSchema({
      ...hozoUiSchemaCatalog,
      ...(functions ? { functions } : {}),
    }) as {
      functions: Record<string, unknown>
      $defs: { FunctionCall: { properties: { '@call': { enum: string[] } } } }
    }
    assert.deepEqual(schema.$defs.FunctionCall.properties['@call'].enum, [
      ...Object.keys(schema.functions),
      '@index',
    ])
    return Object.keys(schema.functions)
  }
  assert.equal(names().length, 9)
  assert.equal(names(createA2uiBasicFunctions()).length, 14)
})
