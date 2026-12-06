import type { A2uiStore } from './engine.ts'
import type { RendererToAgentErrorMessage } from './protocol.ts'

export type A2uiStreamChunk = string | Uint8Array

export interface A2uiStreamParseError {
  readonly format: 'jsonl' | 'sse'
  readonly message: string
  readonly raw: string
  readonly line?: number
  readonly event?: string
}

export interface A2uiStreamParser {
  /** Feed the next text or UTF-8 byte chunk from any transport. */
  push(chunk: A2uiStreamChunk): void
  /** Flush any buffered UTF-8 bytes and trailing line/event at normal EOF. */
  finish(): void
}

export interface A2uiJsonlParserOptions {
  readonly onMessage: (message: unknown) => void
  readonly onError?: (error: A2uiStreamParseError) => void
}

export interface A2uiSseEventMeta {
  readonly event: string
  readonly id?: string
}

export interface A2uiSseParserOptions {
  readonly onMessage: (message: unknown, meta: A2uiSseEventMeta) => void
  readonly onError?: (error: A2uiStreamParseError) => void
  /**
   * Optional allowlist of SSE `event:` names to parse as A2UI JSON.
   * Events with other names (such as `ping` or `text-delta`) are skipped cleanly.
   */
  readonly eventTypes?: readonly string[]
}

export interface A2uiReadableStreamLike<T = A2uiStreamChunk> {
  getReader(): {
    read(): Promise<{ done: boolean; value?: T }>
    cancel(reason?: unknown): Promise<unknown>
    releaseLock(): void
  }
}

export type A2uiStreamSource =
  | A2uiReadableStreamLike<A2uiStreamChunk>
  | AsyncIterable<A2uiStreamChunk>

export interface A2uiStreamConsumeOptions {
  readonly format: 'jsonl' | 'sse'
  readonly signal?: AbortSignal
  readonly eventTypes?: readonly string[]
  readonly onParseError?: (error: A2uiStreamParseError) => void
  readonly onProtocolError?: (error: RendererToAgentErrorMessage) => void
}

export interface A2uiStreamConsumeResult {
  readonly messagesProcessed: number
  readonly parseErrors: readonly A2uiStreamParseError[]
  readonly protocolErrors: readonly RendererToAgentErrorMessage[]
  readonly aborted: boolean
}

function createChunkDecoder(): { decode(chunk: A2uiStreamChunk): string; flush(): string } {
  let decoder: TextDecoder | undefined
  let started = false

  const stripBom = (text: string): string => {
    if (started || text.length === 0) return text
    started = true
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  }

  return {
    decode(chunk) {
      if (typeof chunk === 'string') return stripBom(chunk)
      decoder ??= new TextDecoder('utf-8')
      return stripBom(decoder.decode(chunk, { stream: true }))
    },
    flush() {
      return decoder ? stripBom(decoder.decode()) : ''
    },
  }
}

/**
 * DOM-free incremental JSONL (NDJSON) parser for progressive A2UI streams.
 *
 * Works identically on Web, Node, and React Native (Hermes): handles arbitrary
 * chunk splits, `\n` and `\r\n`, UTF-8 BOM, blank lines, and malformed-line
 * recovery without stopping subsequent messages.
 */
export function createA2uiJsonlParser(options: A2uiJsonlParserOptions): A2uiStreamParser {
  const decoder = createChunkDecoder()
  let buffer = ''
  let lineNumber = 0
  let pendingCr = false

  const emitLine = (rawLine: string) => {
    lineNumber += 1
    const trimmed = rawLine.trim()
    if (trimmed.length === 0) return
    try {
      const parsed: unknown = JSON.parse(trimmed)
      options.onMessage(parsed)
    } catch (error) {
      options.onError?.({
        format: 'jsonl',
        message: error instanceof Error ? error.message : 'Invalid JSON line.',
        raw: trimmed,
        line: lineNumber,
      })
    }
  }

  const consumeText = (text: string) => {
    if (text.length === 0) return
    let start = 0
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i)
      if (pendingCr) {
        pendingCr = false
        if (ch === 0x0a) {
          start = i + 1
          continue
        }
      }
      if (ch === 0x0a || ch === 0x0d) {
        buffer += text.slice(start, i)
        emitLine(buffer)
        buffer = ''
        start = i + 1
        if (ch === 0x0d) pendingCr = true
      }
    }
    if (start < text.length) buffer += text.slice(start)
  }

  return {
    push(chunk) {
      consumeText(decoder.decode(chunk))
    },
    finish() {
      consumeText(decoder.flush())
      pendingCr = false
      if (buffer.length > 0) {
        const trailing = buffer
        buffer = ''
        emitLine(trailing)
      }
    },
  }
}

/**
 * DOM-free incremental Server-Sent Events (`text/event-stream`) parser for
 * progressive A2UI streams.
 *
 * Implements WHATWG SSE framing (`data:` concatenation, `event:`, `id:`,
 * `:` comments, `\r\n`/`\n`/`\r` line breaks) and ignores the common `[DONE]`
 * sentinel used by LLM streaming endpoints.
 */
export function createA2uiSseParser(options: A2uiSseParserOptions): A2uiStreamParser {
  const decoder = createChunkDecoder()
  const allowedEvents = options.eventTypes ? new Set(options.eventTypes) : undefined
  let lineBuffer = ''
  let pendingCr = false
  let dataLines: string[] = []
  let eventName = ''
  let lastEventId: string | undefined

  const dispatchEvent = () => {
    if (dataLines.length === 0) {
      eventName = ''
      return
    }
    const rawData = dataLines.join('\n')
    const resolvedEvent = eventName || 'message'
    dataLines = []
    eventName = ''

    const trimmed = rawData.trim()
    if (trimmed.length === 0 || trimmed === '[DONE]') return
    if (allowedEvents && !allowedEvents.has(resolvedEvent)) return

    try {
      const parsed: unknown = JSON.parse(rawData)
      options.onMessage(
        parsed,
        lastEventId === undefined
          ? { event: resolvedEvent }
          : { event: resolvedEvent, id: lastEventId },
      )
    } catch (error) {
      options.onError?.({
        format: 'sse',
        message: error instanceof Error ? error.message : 'Invalid JSON in SSE event data.',
        raw: rawData,
        event: resolvedEvent,
      })
    }
  }

  const processLine = (line: string) => {
    if (line.length === 0) {
      dispatchEvent()
      return
    }
    if (line.charCodeAt(0) === 0x3a) {
      // Comment / keepalive line starting with ':'.
      return
    }
    const colon = line.indexOf(':')
    let field: string
    let value: string
    if (colon === -1) {
      field = line
      value = ''
    } else {
      field = line.slice(0, colon)
      value = line.slice(colon + 1)
      if (value.charCodeAt(0) === 0x20) value = value.slice(1)
    }

    if (field === 'data') {
      dataLines.push(value)
    } else if (field === 'event') {
      eventName = value
    } else if (field === 'id') {
      if (!value.includes('\0')) lastEventId = value
    }
  }

  const consumeText = (text: string) => {
    if (text.length === 0) return
    let start = 0
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i)
      if (pendingCr) {
        pendingCr = false
        if (ch === 0x0a) {
          start = i + 1
          continue
        }
      }
      if (ch === 0x0a || ch === 0x0d) {
        lineBuffer += text.slice(start, i)
        processLine(lineBuffer)
        lineBuffer = ''
        start = i + 1
        if (ch === 0x0d) pendingCr = true
      }
    }
    if (start < text.length) lineBuffer += text.slice(start)
  }

  return {
    push(chunk) {
      consumeText(decoder.decode(chunk))
    },
    finish() {
      consumeText(decoder.flush())
      pendingCr = false
      if (lineBuffer.length > 0) {
        const trailing = lineBuffer
        lineBuffer = ''
        processLine(trailing)
      }
      // Dispatch a complete trailing event when an HTTP stream closes cleanly
      // without a final blank line.
      dispatchEvent()
    },
  }
}

function isReadableStreamLike(
  source: A2uiStreamSource,
): source is A2uiReadableStreamLike<A2uiStreamChunk> {
  return (
    typeof source === 'object' &&
    source !== null &&
    'getReader' in source &&
    typeof source.getReader === 'function'
  )
}

/**
 * Feeds a `ReadableStream` or `AsyncIterable` of JSONL or SSE chunks directly
 * into an `A2uiStore`, respecting `AbortSignal` without throwing on abort.
 */
export async function consumeA2uiStream(
  store: A2uiStore,
  source: A2uiStreamSource,
  options: A2uiStreamConsumeOptions,
): Promise<A2uiStreamConsumeResult> {
  const parseErrors: A2uiStreamParseError[] = []
  const protocolErrors: RendererToAgentErrorMessage[] = []
  let messagesProcessed = 0
  let aborted = Boolean(options.signal?.aborted)

  const handleMessage = (message: unknown) => {
    if (aborted) return
    messagesProcessed += 1
    const errors = store.processMessage(message)
    for (const err of errors) {
      protocolErrors.push(err)
      options.onProtocolError?.(err)
    }
  }

  const handleParseError = (error: A2uiStreamParseError) => {
    if (aborted) return
    parseErrors.push(error)
    options.onParseError?.(error)
  }

  const parser =
    options.format === 'sse'
      ? createA2uiSseParser({
          onMessage: handleMessage,
          onError: handleParseError,
          eventTypes: options.eventTypes,
        })
      : createA2uiJsonlParser({
          onMessage: handleMessage,
          onError: handleParseError,
        })

  if (aborted) {
    if (isReadableStreamLike(source)) {
      const reader = source.getReader()
      try {
        await reader.cancel(options.signal?.reason)
      } finally {
        reader.releaseLock()
      }
    }
    return { messagesProcessed, parseErrors, protocolErrors, aborted: true }
  }

  if (isReadableStreamLike(source)) {
    const reader = source.getReader()
    const onAbort = () => {
      aborted = true
      void reader.cancel(options.signal?.reason).catch(() => {})
    }
    options.signal?.addEventListener('abort', onAbort, { once: true })
    try {
      while (!aborted) {
        const { done, value } = await reader.read()
        if (done || aborted) break
        if (value !== undefined) parser.push(value)
      }
    } finally {
      options.signal?.removeEventListener('abort', onAbort)
      reader.releaseLock()
    }
  } else {
    const iterator = source[Symbol.asyncIterator]()
    const onAbort = () => {
      aborted = true
      if (typeof iterator.return === 'function') {
        void iterator.return().catch(() => {})
      }
    }
    options.signal?.addEventListener('abort', onAbort, { once: true })
    try {
      while (!aborted) {
        const next = await iterator.next()
        if (next.done || aborted) break
        parser.push(next.value)
      }
    } finally {
      options.signal?.removeEventListener('abort', onAbort)
    }
  }

  if (!aborted) parser.finish()
  return { messagesProcessed, parseErrors, protocolErrors, aborted }
}
