/**
 * Markdown that arrives while the app runs -- an agent's reply, an A2UI
 * `Text` -- drawn with Hozo components, the same on the Web and on Native.
 *
 * The string is data, so the compiler never sees it: it is parsed here, at
 * runtime. What each kind of element looks like is not data. Every class
 * below is a literal, compiled in the consumer's build like the rest of this
 * package, so a heading looks the same whatever the text says (#2566).
 *
 * Its own entry point, `@hozo/ui/markdown`, because of the parser: Metro
 * does not tree-shake, and an app that never draws Markdown should not ship
 * marked because it imported a Button.
 *
 * Raw HTML is dropped, never rendered: the text may come from a model, and
 * HTML is the one thing in Markdown that can do more than format. `<br>` is
 * the exception, as the only way to break a line inside a table's cell. Images
 * show their alternative text. A link is a link only when the caller says
 * what following one means (`onLinkPress`) and its address is one a person
 * expects a link to open; otherwise it is its text.
 */

import {
  Code,
  cx,
  Del,
  Emphasis,
  Heading,
  LineBreak,
  Link,
  List,
  ListItem,
  NoBreak,
  Paragraph,
  Separator,
  Strong,
  Text,
  View,
} from '@hozo/core'
import { Lexer, type Token, type Tokens } from 'marked'
import type { ReactNode } from 'react'

import { CodeBlock } from './code-block.tsx'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table.tsx'

export interface HozoMarkdownProps {
  /** The Markdown source. Text cut off partway, as a stream leaves it, renders as far as it goes. */
  children: string
  /**
   * The box, and the body text inside it: a size or colour here reaches every
   * paragraph and list marker, on React Native as on the Web (#2569).
   * Headings keep their own size.
   */
  className?: string
  /**
   * Called with the address when a link is pressed, instead of the platform
   * opening it. Without it, links are drawn as their text: the text may come
   * from a model, and where it points is the caller's decision. Only
   * `http:`, `https:` and `mailto:` addresses become links either way.
   */
  onLinkPress?: (href: string) => void
}

type OnLinkPress = HozoMarkdownProps['onLinkPress']

/**
 * The size and colour of body text are set once, here, and inherited by every
 * paragraph and list marker, so a caller's text classes on the root are not
 * fighting a size of their own.
 */
const root = 'flex flex-col gap-3 text-base text-hozo-text-body'
const marker = 'text-hozo-text-muted'
const quote = 'flex flex-col gap-3 border-s-4 border-hozo-border-strong ps-4 text-hozo-text-muted'
const listItem = 'flex flex-row gap-2'
const itemBody = 'flex min-w-0 flex-1 flex-col gap-2'
const rule = 'bg-hozo-border web:forced-colors:bg-[CanvasText]'
/**
 * The corners reach only the Web: a `Text` nested in a line on React Native
 * takes a background and nothing that shapes its box, neither padding nor a
 * radius. A `View` would take both but cannot wrap across a line, and a long
 * command would run past the edge. So the padding is text, the same on both
 * platforms: a narrow no-break space each side carries the background past
 * the code, wraps with it, and cannot be broken away from it.
 */
const link = 'text-hozo-accent-text underline'
const inlineCode = 'rounded-hozo-inset bg-hozo-surface-sunken font-mono'
const PAD = String.fromCodePoint(0x202f)
const BULLET = String.fromCodePoint(0x2022)
const BALLOT = String.fromCodePoint(0x2610)
const BALLOT_CHECKED = String.fromCodePoint(0x2611)

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: String.fromCodePoint(0xa0),
}

/**
 * marked leaves entities as written, for an HTML renderer to resolve. There
 * is no HTML here, so they are resolved by hand: the common named ones and
 * every numeric one. An unknown name stays as typed rather than vanishing.
 */
export function decodeEntities(text: string): string {
  return text.replace(/&(#[xX][0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body[0] !== '#') return ENTITIES[body] ?? whole
    const code =
      body[1] === 'x' || body[1] === 'X'
        ? Number.parseInt(body.slice(2), 16)
        : Number(body.slice(1))
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : String.fromCodePoint(0xfffd)
  })
}

const LINK_SCHEMES = new Set(['http', 'https', 'mailto'])

/**
 * The address a link may open, or `undefined`. A scheme is required: a
 * relative address means nothing in a reply that has no page of its own, and
 * `javascript:` or `data:` must never be one press away.
 */
export function linkTarget(href: string): string | undefined {
  const target = decodeEntities(href).trim()
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(target)?.[1]?.toLowerCase()
  return scheme && LINK_SCHEMES.has(scheme) ? target : undefined
}

/** Soft line breaks, with the indentation that follows them, as one space. */
function softBreaks(text: string): string {
  return text.replace(/[ \t]*\n[ \t]*/g, ' ')
}

/**
 * Each token with where it starts in the source, as its key. That offset is
 * a block's identity: text streaming in only appends, so what is already
 * drawn keeps its key and is not mounted again.
 */
function atOffsets<T extends { raw: string }>(
  tokens: readonly T[] | undefined,
  render: (token: T, key: number, index: number) => ReactNode,
): ReactNode[] {
  let offset = 0
  return (tokens ?? []).map((token, index) => {
    const key = offset
    offset += token.raw.length
    return render(token, key, index)
  })
}

// Keep this a component, like Blocks. The Native compiler can add a theme
// hook for the code and link colours. A callback runs once per token, so
// putting that hook there would change the hook count as a reply streams.
function Inline({
  tokens,
  onLinkPress,
}: {
  tokens: readonly Token[] | undefined
  onLinkPress: OnLinkPress
}) {
  return atOffsets(tokens, (token, key) => {
    switch (token.type) {
      // A line break inside a paragraph is a space in Markdown. React Native
      // would draw it as a break, so it becomes the space the Web shows.
      case 'text':
        return 'tokens' in token && token.tokens ? (
          <Inline key={key} tokens={token.tokens} onLinkPress={onLinkPress} />
        ) : (
          softBreaks(decodeEntities(token.text))
        )
      case 'escape':
        return token.text
      case 'strong':
        return (
          <Strong key={key}>
            <Inline tokens={token.tokens} onLinkPress={onLinkPress} />
          </Strong>
        )
      case 'em':
        return (
          <Emphasis key={key}>
            <Inline tokens={token.tokens} onLinkPress={onLinkPress} />
          </Emphasis>
        )
      case 'del':
        return (
          <Del key={key}>
            <Inline tokens={token.tokens} onLinkPress={onLinkPress} />
          </Del>
        )
      case 'codespan':
        return (
          <Code key={key} className={inlineCode}>
            {`${PAD}${decodeEntities(token.text)}${PAD}`}
          </Code>
        )
      // A hard break: two spaces or a backslash at the end of a line. A
      // `'\n'` would break on Native and collapse on the Web (decision 016).
      case 'br':
        return <LineBreak key={key} />
      case 'link': {
        const href = onLinkPress ? linkTarget(token.href) : undefined
        if (!onLinkPress || !href) {
          return <Inline key={key} tokens={token.tokens} onLinkPress={onLinkPress} />
        }
        // A real `href` still, so the Web announces and hovers it as the link
        // it is; the press goes to the caller instead of the platform.
        return (
          <Link
            key={key}
            href={href}
            className={link}
            onPress={(event) => {
              event.preventDefault()
              onLinkPress(href)
            }}
          >
            <Inline tokens={token.tokens} onLinkPress={onLinkPress} />
          </Link>
        )
      }
      case 'image':
        return decodeEntities(token.text)
      case 'html':
        return LINE_BREAK.test(token.raw) ? <LineBreak key={key} /> : null
      default:
        return 'text' in token && typeof token.text === 'string' ? decodeEntities(token.text) : null
    }
  })
}

const LINE_BREAK = /^<br\s*\/?>$/i

/** What the tokens say once drawn, without their marks. */
function wordsOf(tokens: readonly Token[] | undefined): string {
  return (tokens ?? [])
    .map((token) => {
      if (token.type === 'br') return ' '
      if (token.type === 'html') return LINE_BREAK.test(token.raw) ? ' ' : ''
      if (token.type === 'escape') return token.text
      if ('tokens' in token && token.tokens) return wordsOf(token.tokens)
      return 'text' in token && typeof token.text === 'string'
        ? softBreaks(decodeEntities(token.text))
        : ''
    })
    .join('')
}
// How the React Native table names a cell with bold text or code in it with
// its column. It reads elements, and cannot see into one of these.
;(Inline as { hozoWords?: (props: { tokens: readonly Token[] | undefined }) => string }).hozoWords =
  ({ tokens }) => wordsOf(tokens)

/** Whether `Inline` draws a link that can be pressed. */
const hasLink = (tokens: readonly Token[] | undefined): boolean =>
  (tokens ?? []).some(
    (token) =>
      (token.type === 'link' && linkTarget(token.href) !== undefined) ||
      ('tokens' in token && hasLink(token.tokens)),
  )

/** A cell's words when words are all it holds, or `undefined`. */
function plainText(tokens: readonly Token[]): string | undefined {
  let text = ''
  for (const token of tokens) {
    if (token.type === 'escape') text += token.text
    else if (token.type === 'text' && !('tokens' in token && token.tokens))
      text += softBreaks(decodeEntities(token.text))
    else return undefined
  }
  return text
}

/**
 * Words alone go to a cell as a string. Marks and links go in a `Text`, and
 * the cell's key then says when to measure it again, since the same words may
 * have become bold. The React Native table takes a cell given a press handler
 * for one with something to press, and leaves it in pieces for a reader, so
 * only a cell with a link in it gets the handler.
 */
function MarkdownTable({ table, onLinkPress }: { table: Tokens.Table; onLinkPress: OnLinkPress }) {
  const cells = (row: readonly Tokens.TableCell[]) =>
    row.map((cell, column) => {
      const words = plainText(cell.tokens)
      const align = cell.align === 'right' ? 'end' : cell.align === 'center' ? 'center' : 'start'
      // A corner left empty heads nothing, so it is not a header cell.
      const Part = cell.header && cell.text !== '' ? TableHead : TableCell
      return (
        <Part key={words === undefined ? `${column}:${cell.text}` : column} align={align}>
          {words ?? (
            <Text>
              <Inline
                tokens={cell.tokens}
                onLinkPress={hasLink(cell.tokens) ? onLinkPress : undefined}
              />
            </Text>
          )}
        </Part>
      )
    })
  return (
    <Table scrollable>
      <TableHeader>
        <TableRow>{cells(table.header)}</TableRow>
      </TableHeader>
      <TableBody>
        {atOffsets(
          // A row has no source of its own to be keyed by, and rows only append.
          table.rows.map((row) => ({ raw: ' ', row })),
          ({ row }, key) => (
            <TableRow key={key}>{cells(row)}</TableRow>
          ),
        )}
      </TableBody>
    </Table>
  )
}

function Items({ list, onLinkPress }: { list: Tokens.List; onLinkPress: OnLinkPress }) {
  const start = typeof list.start === 'number' ? list.start : 1
  return atOffsets(list.items, (item, key, index) => {
    const body = item.tokens.filter((token) => token.type !== 'checkbox')
    const mark = item.task
      ? item.checked
        ? BALLOT_CHECKED
        : BALLOT
      : list.ordered
        ? `${start + index}.`
        : BULLET
    // NoBreak rather than Text: it carries `aria-hidden` on both platforms.
    // The list already says it is a list; the marker read aloud would say
    // it again, and "3." twice where a reader counts items itself.
    return (
      <ListItem key={key} className={listItem}>
        <NoBreak aria-hidden className={marker}>
          {mark}
        </NoBreak>
        <View className={itemBody}>
          <Blocks tokens={body} onLinkPress={onLinkPress} />
        </View>
      </ListItem>
    )
  })
}

function Blocks({
  tokens,
  onLinkPress,
}: {
  tokens: readonly Token[] | undefined
  onLinkPress: OnLinkPress
}) {
  return atOffsets(tokens, (token, key) => {
    switch (token.type) {
      case 'paragraph':
      case 'text':
        return (
          <Paragraph key={key}>
            {'tokens' in token && token.tokens ? (
              <Inline tokens={token.tokens} onLinkPress={onLinkPress} />
            ) : (
              softBreaks(decodeEntities(token.text))
            )}
          </Paragraph>
        )
      case 'heading':
        return (
          <Heading
            key={key}
            level={token.depth as 1 | 2 | 3 | 4 | 5 | 6}
            className={cx(
              token.depth === 1
                ? 'text-2xl leading-9 font-bold'
                : token.depth === 2
                  ? 'text-xl leading-8 font-bold'
                  : token.depth === 3
                    ? 'text-lg leading-7 font-semibold'
                    : 'text-base leading-7 font-semibold',
              'text-hozo-text',
            )}
          >
            <Inline tokens={token.tokens} onLinkPress={onLinkPress} />
          </Heading>
        )
      case 'code':
        return (
          // `copy`: code in a reply is there to be used. On React Native the
          // button shows once the app supplies a clipboard
          // (`CodeClipboardProvider`), and nothing shows until then.
          <CodeBlock
            key={key}
            lines={token.text.split('\n').map((tokens: string) => ({ tokens }))}
            copy
          />
        )
      case 'blockquote':
        return (
          <View key={key} className={quote}>
            <Blocks tokens={token.tokens} onLinkPress={onLinkPress} />
          </View>
        )
      case 'list':
        return (
          <List key={key} ordered={token.ordered}>
            <Items list={token as Tokens.List} onLinkPress={onLinkPress} />
          </List>
        )
      case 'table':
        return <MarkdownTable key={key} table={token as Tokens.Table} onLinkPress={onLinkPress} />
      case 'hr':
        return <Separator key={key} className={rule} />
      // Nothing to draw: blank lines, link definitions, and HTML, which is
      // never rendered.
      case 'space':
      case 'def':
      case 'html':
        return null
      // Anything else shows its source, which is still readable, rather than
      // vanishing.
      default:
        return <Paragraph key={key}>{decodeEntities(token.raw.trim())}</Paragraph>
    }
  })
}

/** The block tokens `source` parses to, GitHub-flavoured, with nothing rendered. */
export function parseMarkdown(source: string): Token[] {
  return Lexer.lex(source, { gfm: true })
}

export function HozoMarkdown({ children, className, onLinkPress }: HozoMarkdownProps) {
  return (
    <View className={cx(root, className)}>
      <Blocks tokens={parseMarkdown(children)} onLinkPress={onLinkPress} />
    </View>
  )
}

export { HozoMarkdown as Markdown, type HozoMarkdownProps as MarkdownProps }
