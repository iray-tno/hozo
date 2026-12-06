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
 * HTML is the one thing in Markdown that can do more than format. Images
 * show their alternative text. Links show their text and go nowhere yet.
 */

import {
  Code,
  cx,
  Del,
  Emphasis,
  Heading,
  List,
  ListItem,
  NoBreak,
  Paragraph,
  Separator,
  Strong,
  View,
} from '@hozo/core'
import { Lexer, type Token, type Tokens } from 'marked'
import { Fragment, type ReactNode } from 'react'

import { CodeBlock } from './code-block.tsx'

export interface HozoMarkdownProps {
  /** The Markdown source. Text cut off partway, as a stream leaves it, renders as far as it goes. */
  children: string
  /** The box: spacing, width, a background. */
  className?: string
  /**
   * The text: size, weight and colour for every paragraph and list marker.
   * Headings keep their own. A separate prop because React Native does not
   * inherit text styles from a `View`, and a class handed to `className` at
   * runtime reaches only the box there (#2569).
   */
  textClassName?: string
}

/**
 * The size and colour of body text are set once, here, and inherited by every
 * paragraph and list marker, so a caller's `textClassName` on them is not
 * fighting a size of their own.
 */
const root = 'flex flex-col gap-3 text-base text-hozo-text-body'
const marker = 'text-hozo-text-muted'
const quote = 'flex flex-col gap-3 border-s-4 border-hozo-border-strong ps-4 text-hozo-text-muted'
const listItem = 'flex flex-row gap-2'
const itemBody = 'flex min-w-0 flex-1 flex-col gap-2'
const rule = 'bg-hozo-border'
/**
 * The corners reach only the Web: a `Text` nested in a line on React Native
 * takes a background and nothing that shapes its box, neither padding nor a
 * radius. A `View` would take both but cannot wrap across a line, and a long
 * command would run past the edge. So the padding is text, the same on both
 * platforms: a narrow no-break space each side carries the background past
 * the code, wraps with it, and cannot be broken away from it.
 */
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

function inline(tokens: readonly Token[] | undefined): ReactNode[] {
  return atOffsets(tokens, (token, key) => {
    switch (token.type) {
      // A line break inside a paragraph is a space in Markdown. React Native
      // would draw it as a break, so it becomes the space the Web shows.
      case 'text':
        return 'tokens' in token && token.tokens ? (
          <Fragment key={key}>{inline(token.tokens)}</Fragment>
        ) : (
          softBreaks(decodeEntities(token.text))
        )
      case 'escape':
        return token.text
      case 'strong':
        return <Strong key={key}>{inline(token.tokens)}</Strong>
      case 'em':
        return <Emphasis key={key}>{inline(token.tokens)}</Emphasis>
      case 'del':
        return <Del key={key}>{inline(token.tokens)}</Del>
      case 'codespan':
        return (
          <Code key={key} className={inlineCode}>
            {`${PAD}${decodeEntities(token.text)}${PAD}`}
          </Code>
        )
      case 'br':
        return '\n'
      // Its text, without the destination: following a link needs the
      // caller to say how, and that comes in a later slice of #2566.
      case 'link':
        return <Fragment key={key}>{inline(token.tokens)}</Fragment>
      case 'image':
        return decodeEntities(token.text)
      case 'html':
        return null
      default:
        return 'text' in token && typeof token.text === 'string' ? decodeEntities(token.text) : null
    }
  })
}

/**
 * Components, not helpers, and the text's classes are their `className`:
 * the compiler recognises a component's own class prop handed on by its name,
 * and not a class passed as a function argument or under another name. On
 * these two, `className` is the look of the text, never of a box.
 */
interface TextLook {
  className?: string
}

function Items({ list, className }: TextLook & { list: Tokens.List }) {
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
        <NoBreak aria-hidden className={cx(marker, className)}>
          {mark}
        </NoBreak>
        <View className={itemBody}>
          <Blocks tokens={body} className={className} />
        </View>
      </ListItem>
    )
  })
}

function Blocks({ tokens, className }: TextLook & { tokens: readonly Token[] | undefined }) {
  return atOffsets(tokens, (token, key) => {
    switch (token.type) {
      case 'paragraph':
      case 'text':
        return (
          <Paragraph key={key} className={className}>
            {'tokens' in token && token.tokens
              ? inline(token.tokens)
              : softBreaks(decodeEntities(token.text))}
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
            {inline(token.tokens)}
          </Heading>
        )
      case 'code':
        return (
          <CodeBlock
            key={key}
            lines={token.text.split('\n').map((tokens: string) => ({ tokens }))}
          />
        )
      case 'blockquote':
        return (
          <View key={key} className={quote}>
            <Blocks tokens={token.tokens} className={className} />
          </View>
        )
      case 'list':
        return (
          <List key={key} ordered={token.ordered}>
            <Items list={token as Tokens.List} className={className} />
          </List>
        )
      case 'hr':
        return <Separator key={key} className={rule} />
      // Nothing to draw: blank lines, link definitions, and HTML, which is
      // never rendered.
      case 'space':
      case 'def':
      case 'html':
        return null
      // Anything else -- a table, for now -- shows its source, which is
      // still readable, rather than vanishing.
      default:
        return (
          <Paragraph key={key} className={className}>
            {decodeEntities(token.raw.trim())}
          </Paragraph>
        )
    }
  })
}

/** The block tokens `source` parses to, GitHub-flavoured, with nothing rendered. */
export function parseMarkdown(source: string): Token[] {
  return Lexer.lex(source, { gfm: true })
}

export function HozoMarkdown({ children, className, textClassName }: HozoMarkdownProps) {
  return (
    <View className={cx(root, className)}>
      <Blocks tokens={parseMarkdown(children)} className={textClassName} />
    </View>
  )
}

export { HozoMarkdown as Markdown, type HozoMarkdownProps as MarkdownProps }
