/**
 * The `${...}` templates A2UI's Basic Catalog gives `formatString`: literals,
 * data paths and calls with named arguments, nested up to 100 deep.
 */
export type TemplatePart =
  | string
  | number
  | boolean
  | { readonly '@path': string }
  | { readonly '@call': string; readonly args: Record<string, TemplatePart | null> }

export class TemplateError extends Error {}

const MAX_DEPTH = 100
const NUMBER_START = /^[+-]?(?:\d|\.\d)/
const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
const ESCAPES: Readonly<Record<string, string>> = { n: '\n', t: '\t', r: '\r' }

/**
 * Built when first used and not written as a literal: an engine without Unicode
 * property escapes would refuse the whole bundle. Such an engine gets every
 * non-ASCII character as a letter.
 */
function identifierPattern(property: string, ascii: string): RegExp {
  try {
    return new RegExp(`^[\\p{${property}}${ascii}]$`, 'u')
  } catch {
    return new RegExp(
      `^[A-Za-z${ascii}${property === 'XID_Continue' ? '0-9' : ''}\\u0080-\\uffff]+$`,
    )
  }
}

let startPattern: RegExp | undefined
let continuePattern: RegExp | undefined

const isStart = (char: string) => {
  startPattern ??= identifierPattern('XID_Start', '_')
  return startPattern.test(char)
}
const isContinue = (char: string) => {
  continuePattern ??= identifierPattern('XID_Continue', '_')
  return continuePattern.test(char)
}
const isPathCharacter = (char: string) =>
  char === '/' || char === '.' || char === '-' || isContinue(char)

const isName = (token: string) => {
  const [first, ...rest] = token
  return first !== undefined && isStart(first) && rest.every(isContinue)
}

class Scanner {
  position = 0
  readonly source: string

  constructor(source: string) {
    this.source = source
  }

  get done() {
    return this.position >= this.source.length
  }

  peek(text: string) {
    return this.source.startsWith(text, this.position)
  }

  take(text: string) {
    if (!this.peek(text)) return false
    this.position += text.length
    return true
  }

  /** One code point, so that an astral letter is not split. */
  next(): string {
    const code = this.source.codePointAt(this.position)
    return code === undefined ? '' : String.fromCodePoint(code)
  }

  skipSpace() {
    while (!this.done && /\s/.test(this.source[this.position] ?? '')) this.position++
  }

  takeWhile(test: (char: string) => boolean) {
    const start = this.position
    while (!this.done && test(this.next())) this.position += this.next().length
    return this.source.slice(start, this.position)
  }
}

function parseString(scanner: Scanner, quote: string): string {
  let text = ''
  while (!scanner.done) {
    const char = scanner.next()
    scanner.position += char.length
    if (char === quote) return text
    if (char !== '\\') {
      text += char
      continue
    }
    const escaped = scanner.next()
    scanner.position += escaped.length
    text += ESCAPES[escaped] ?? escaped
  }
  throw new TemplateError('Unclosed string literal')
}

function parseNumber(token: string): number {
  if (!NUMBER.test(token)) throw new TemplateError(`Invalid number literal "${token}"`)
  const value = Number(token)
  if (!Number.isFinite(value)) throw new TemplateError(`Number "${token}" is out of range`)
  return value === 0 ? 0 : value
}

function parseArguments(scanner: Scanner, depth: number): Record<string, TemplatePart | null> {
  const args: Record<string, TemplatePart | null> = {}
  scanner.skipSpace()
  if (scanner.take(')')) return args
  for (;;) {
    scanner.skipSpace()
    const name = scanner.takeWhile(isContinue)
    scanner.skipSpace()
    if (!name && scanner.peek(':')) throw new TemplateError("Expected argument name before ':'")
    if (!isName(name) || !scanner.take(':'))
      throw new TemplateError(`Expected ':' after argument name "${name}"`)
    Object.defineProperty(args, name, {
      value: parseExpression(scanner, depth + 1),
      enumerable: true,
      configurable: true,
      writable: true,
    })
    scanner.skipSpace()
    const more = scanner.take(',')
    scanner.skipSpace()
    if (scanner.take(')')) return args
    if (more) continue
    throw new TemplateError("Expected ')' after function arguments")
  }
}

function parseExpression(scanner: Scanner, depth: number): TemplatePart | null {
  if (depth > MAX_DEPTH) throw new TemplateError('Max recursion depth reached')
  scanner.skipSpace()

  if (scanner.take('${')) {
    const inner = parseExpression(scanner, depth + 1)
    scanner.skipSpace()
    if (!scanner.take('}')) throw closingError(scanner)
    return inner
  }
  for (const quote of ["'", '"']) if (scanner.take(quote)) return parseString(scanner, quote)

  if (NUMBER_START.test(scanner.source.slice(scanner.position, scanner.position + 3))) {
    return parseNumber(scanner.takeWhile((char) => /[\d.eE+-]/.test(char)))
  }

  const systemCall = scanner.take('@')
  const token = scanner.takeWhile(isPathCharacter)
  if (scanner.take('(')) {
    if (!isName(token)) throw new TemplateError(`Invalid function name "${token}"`)
    const args = parseArguments(scanner, depth)
    return { '@call': systemCall ? `@${token}` : token, args }
  }
  if (systemCall || !token) {
    throw scanner.done ? closingError(scanner) : new TemplateError('Unexpected characters')
  }
  if (token === 'true') return true
  if (token === 'false') return false
  if (token === 'null') return null
  return { '@path': token }
}

function closingError(scanner: Scanner): TemplateError {
  return new TemplateError(
    scanner.done
      ? 'Unclosed interpolation'
      : `Unexpected characters at ${scanner.position} in the expression`,
  )
}

/** Splits a template into literal text and the expressions between it. */
export function parseTemplate(template: string): readonly TemplatePart[] {
  const parts: TemplatePart[] = []
  const scanner = new Scanner(template)
  let text = ''
  while (!scanner.done) {
    if (scanner.take('\\${')) {
      text += '${'
    } else if (scanner.take('${')) {
      const part = parseExpression(scanner, 1)
      scanner.skipSpace()
      if (!scanner.take('}')) throw closingError(scanner)
      if (part === null) continue
      if (text) parts.push(text)
      text = ''
      parts.push(part)
    } else {
      text += template[scanner.position]
      scanner.position++
    }
  }
  if (text) parts.push(text)
  return parts
}
