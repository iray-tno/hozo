import { hozoRuntimeText } from '@hozo/engine'
import {
  type HozoDataProps,
  hozoDataProps,
  Link,
  type LinkProps,
  Text,
  type TextProps,
} from '@hozo/primitives'
import type { AriaRole, CSSProperties, ReactNode } from 'react'

export { Link, type LinkProps, Text, type TextProps }

export interface TypographyUniversalProps extends HozoDataProps {
  className?: string
  children?: ReactNode
  style?: CSSProperties
  testID?: string
  nativeID?: string
  accessibilityLabel?: string
  accessibilityLanguage?: string
  accessibilityHint?: string
  /**
   * `alert` or `status` makes an inline message announced, as on `View`;
   * the element keeps its own semantics (#2499).
   */
  role?: AriaRole
  accessibilityLiveRegion?: 'none' | 'polite' | 'assertive'
  'aria-hidden'?: boolean
}

export type SemanticTextProps = TypographyUniversalProps

export interface HeadingProps extends TypographyUniversalProps {
  level?: 1 | 2 | 3 | 4 | 5 | 6
}

function domProps(props: Omit<TypographyUniversalProps, 'style' | 'className' | 'children'>) {
  return {
    'data-testid': props.testID,
    id: props.nativeID,
    role: props.role,
    'aria-live':
      props.accessibilityLiveRegion === 'none' ? undefined : props.accessibilityLiveRegion,
    'aria-label': props.accessibilityLabel,
    lang: props.accessibilityLanguage,
    'aria-description': props.accessibilityHint,
    'aria-hidden': props['aria-hidden'],
    ...hozoDataProps(props),
  }
}

export function Paragraph({ className, children, style, ...props }: SemanticTextProps) {
  const breaks = hozoRuntimeText(children)
  return (
    <>
      {breaks}
      <p data-hozo-text={breaks && ''} className={className} style={style} {...domProps(props)}>
        {children}
      </p>
    </>
  )
}

export function Heading({ level = 1, className, children, style, ...props }: HeadingProps) {
  const Tag = `h${Math.min(6, Math.max(1, level))}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  const breaks = hozoRuntimeText(children)
  return (
    <>
      {breaks}
      <Tag data-hozo-text={breaks && ''} className={className} style={style} {...domProps(props)}>
        {children}
      </Tag>
    </>
  )
}

export function Strong({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <strong className={className} style={style} {...domProps(props)}>
      {children}
    </strong>
  )
}

export function Emphasis({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <em className={className} style={style} {...domProps(props)}>
      {children}
    </em>
  )
}

export function Underline({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <u className={className} style={style} {...domProps(props)}>
      {children}
    </u>
  )
}

export function Strikethrough({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <s className={className} style={style} {...domProps(props)}>
      {children}
    </s>
  )
}

export function Ins({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <ins className={className} style={style} {...domProps(props)}>
      {children}
    </ins>
  )
}

export function Del({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <del className={className} style={style} {...domProps(props)}>
      {children}
    </del>
  )
}

export function Sub({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <sub className={className} style={style} {...domProps(props)}>
      {children}
    </sub>
  )
}

export function Sup({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <sup className={className} style={style} {...domProps(props)}>
      {children}
    </sup>
  )
}

export function Code({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <code className={className} style={style} {...domProps(props)}>
      {children}
    </code>
  )
}

/**
 * A block whose spaces and line breaks are the content, a code sample above
 * all. Holds phrasing content -- put a `Code` inside for code, as `<pre><code>`
 * is written by hand.
 */
export function Preformatted({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <pre className={className} style={style} {...domProps(props)}>
      {children}
    </pre>
  )
}

export function Small({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <small className={className} style={style} {...domProps(props)}>
      {children}
    </small>
  )
}

export function Mark({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <mark className={className} style={style} {...domProps(props)}>
      {children}
    </mark>
  )
}

export function NoBreak({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <span className={className} style={{ whiteSpace: 'nowrap', ...style }} {...domProps(props)}>
      {children}
    </span>
  )
}

export function Ruby({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <ruby className={className} style={style} {...domProps(props)}>
      {children}
    </ruby>
  )
}

export function RubyText({ className, children, style, ...props }: TypographyUniversalProps) {
  return (
    <rt className={className} style={style} {...domProps(props)}>
      {children}
    </rt>
  )
}

// Both spellings, the way `TermList` reads both. The member keeps the
// full name rather than shortening to `Text`: a flat export has to be
// readable on its own, and a `<Text>` that meant the annotation would
// not be. The compiler recognises the pair in `hozo_parser`.
Ruby.RubyText = RubyText

/**
 * A line break inside text: `<br>` here, a `"\n"` on React Native.
 *
 * A component rather than something the compiler rewrites, so it works in
 * inline children the build cannot see into text -- a function that returns
 * them, as a Markdown renderer does (decision 016). Like a `<br>`, it belongs
 * inside text; on React Native a newline outside a `Text` fails as any bare
 * string does.
 */
export function LineBreak() {
  return <br />
}
