import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  type A2uiStreamParseError,
  consumeA2uiStream,
  createA2uiJsonlParser,
  createA2uiSseParser,
  createA2uiStore,
  defineA2uiCatalog,
  defineA2uiComponent,
  type RendererToAgentErrorMessage,
} from '../dist/index.js'
import { HOZO_A2UI_CATALOG_ID, hozoUiSchemaCatalog } from '../dist/schemas.js'

const stubCatalog = defineA2uiCatalog({
  id: hozoUiSchemaCatalog.id,
  description: hozoUiSchemaCatalog.description,
  components: Array.from(hozoUiSchemaCatalog.components.values()).map((entry) =>
    defineA2uiComponent({
      name: entry.name,
      description: entry.description,
      schema: entry.schema,
      presenter: () => null,
    }),
  ),
})

test('JSONL parser handles UTF-8 multi-byte splits, BOM, CRLF, blank lines, and malformed-line recovery', () => {
  assert.equal(typeof globalThis.document, 'undefined')

  const messages: unknown[] = []
  const errors: A2uiStreamParseError[] = []
  const parser = createA2uiJsonlParser({
    onMessage: (msg) => messages.push(msg),
    onError: (err) => errors.push(err),
  })

  const payload =
    '\uFEFF{"version":"1.0","label":"日本語テスト"}\r\n' +
    '\r\n' +
    '{bad json}\r\n' +
    '{"version":"1.0","ok":true}'
  const bytes = new TextEncoder().encode(payload)

  // Feed 2 bytes at a time to slice right through multi-byte UTF-8 characters and CRLF pairs.
  for (let i = 0; i < bytes.length; i += 2) {
    parser.push(bytes.subarray(i, i + 2))
  }
  parser.finish()

  assert.deepEqual(messages, [
    { version: '1.0', label: '日本語テスト' },
    { version: '1.0', ok: true },
  ])
  assert.equal(errors.length, 1)
  assert.equal(errors[0]?.format, 'jsonl')
  assert.equal(errors[0]?.line, 3)
  assert.equal(errors[0]?.raw, '{bad json}')
})

test('SSE parser handles multiline data, comments, [DONE], event filtering, metadata, and recovery', () => {
  const received: Array<{ message: unknown; event: string; id?: string }> = []
  const errors: A2uiStreamParseError[] = []
  const parser = createA2uiSseParser({
    eventTypes: ['message', 'a2ui'],
    onMessage: (message, meta) => received.push({ message, ...meta }),
    onError: (err) => errors.push(err),
  })

  const streamText = [
    ': keepalive ping',
    'event: text-delta',
    'data: not json and ignored by eventTypes',
    '',
    'id: 42',
    'event: a2ui',
    'data: {',
    'data:   "version": "1.0",',
    'data:   "step": 1',
    'data: }',
    '',
    'data: {broken',
    '',
    'data: [DONE]',
    '',
    'data: {"version":"1.0","step":2}',
  ].join('\r\n')

  for (let i = 0; i < streamText.length; i += 7) {
    parser.push(streamText.slice(i, i + 7))
  }
  parser.finish()

  assert.deepEqual(received, [
    { message: { version: '1.0', step: 1 }, event: 'a2ui', id: '42' },
    { message: { version: '1.0', step: 2 }, event: 'message', id: '42' },
  ])
  assert.equal(errors.length, 1)
  assert.equal(errors[0]?.format, 'sse')
  assert.equal(errors[0]?.event, 'message')
  assert.equal(errors[0]?.raw, '{broken')
})

test('consumeA2uiStream feeds progressive JSONL ReadableStream and SSE AsyncIterable into A2uiStore', async () => {
  const protocolErrors: RendererToAgentErrorMessage[] = []
  const storeJsonl = createA2uiStore({
    catalogs: [stubCatalog],
    onError: (err) => protocolErrors.push(err),
  })

  const jsonlLines = [
    JSON.stringify({
      version: 'v0.9.1',
      createSurface: { surfaceId: 's1', catalogId: HOZO_A2UI_CATALOG_ID },
    }),
    'not-json-line',
    JSON.stringify({
      version: 'v0.9.1',
      updateComponents: {
        surfaceId: 's1',
        components: [
          { id: 'root', component: 'Text', text: { path: '/msg' } },
          { id: 'bad', component: 'Button', label: 'No', className: 'bg-red-500' },
        ],
      },
    }),
    JSON.stringify({
      version: 'v0.9.1',
      updateComponents: {
        surfaceId: 's1',
        components: [{ id: 'root', component: 'Text', text: { path: '/msg' } }],
      },
    }),
    JSON.stringify({
      version: 'v0.9.1',
      updateDataModel: { surfaceId: 's1', path: '/msg', value: 'Streamed via JSONL' },
    }),
  ].join('\n')

  const encoded = new TextEncoder().encode(jsonlLines)
  const readable = new ReadableStream<Uint8Array>({
    start(controller) {
      const mid = Math.floor(encoded.length / 2)
      controller.enqueue(encoded.subarray(0, mid))
      controller.enqueue(encoded.subarray(mid))
      controller.close()
    },
  })

  const jsonlResult = await consumeA2uiStream(storeJsonl, readable, { format: 'jsonl' })
  assert.equal(jsonlResult.aborted, false)
  assert.equal(jsonlResult.messagesProcessed, 4)
  assert.equal(jsonlResult.parseErrors.length, 1)
  assert.equal(jsonlResult.protocolErrors.length, 1)
  assert.equal(jsonlResult.protocolErrors[0]?.error.code, 'VALIDATION_FAILED')
  assert.equal(protocolErrors.length, 1)
  assert.equal(storeJsonl.getSurface('s1')?.dataModel.msg, 'Streamed via JSONL')

  // Progressive SSE via AsyncIterable<string>
  const storeSse = createA2uiStore({ catalogs: [stubCatalog] })
  async function* sseChunks(): AsyncGenerator<string> {
    yield `event: a2ui\ndata: ${JSON.stringify({
      version: '1.0',
      createSurface: {
        surfaceId: 's2',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [{ id: 'root', component: 'Text', text: { '@path': '/status' } }],
        dataModel: { status: 'Loading' },
      },
    })}\n\n`
    yield `event: a2ui\ndata: ${JSON.stringify({
      version: '1.0',
      updateDataModel: { surfaceId: 's2', path: '/status', value: 'Ready' },
    })}\n\n`
    yield 'data: [DONE]\n\n'
  }

  const sseResult = await consumeA2uiStream(storeSse, sseChunks(), {
    format: 'sse',
    eventTypes: ['a2ui'],
  })
  assert.equal(sseResult.aborted, false)
  assert.equal(sseResult.messagesProcessed, 2)
  assert.equal(sseResult.parseErrors.length, 0)
  assert.equal(sseResult.protocolErrors.length, 0)
  assert.equal(storeSse.getSurface('s2')?.dataModel.status, 'Ready')
})

test('consumeA2uiStream respects AbortSignal (pre-aborted and mid-stream)', async () => {
  const store = createA2uiStore({ catalogs: [stubCatalog] })
  const preAborted = new AbortController()
  preAborted.abort()

  let canceled = false
  const streamA = new ReadableStream<string>({
    start() {},
    cancel() {
      canceled = true
    },
  })
  const resA = await consumeA2uiStream(store, streamA, {
    format: 'jsonl',
    signal: preAborted.signal,
  })
  assert.equal(resA.aborted, true)
  assert.equal(resA.messagesProcessed, 0)
  assert.equal(canceled, true)

  const midAbort = new AbortController()
  async function* slowLines(): AsyncGenerator<string> {
    yield `${JSON.stringify({
      version: '1.0',
      createSurface: {
        surfaceId: 's-abort',
        catalogId: HOZO_A2UI_CATALOG_ID,
        components: [{ id: 'root', component: 'Text', text: 'First' }],
      },
    })}\n`
    midAbort.abort()
    yield `${JSON.stringify({
      version: '1.0',
      updateDataModel: { surfaceId: 's-abort', path: '/late', value: true },
    })}\n`
  }

  const resB = await consumeA2uiStream(store, slowLines(), {
    format: 'jsonl',
    signal: midAbort.signal,
  })
  assert.equal(resB.aborted, true)
  assert.equal(resB.messagesProcessed, 1)
  assert.equal(store.getSurface('s-abort')?.dataModel.late, undefined)
})
