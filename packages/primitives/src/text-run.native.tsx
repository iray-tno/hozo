import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react'
import type { StyleProp, TextStyle } from 'react-native'
import type { HozoPressableState } from './pressable.native.tsx'
import { isBlankText, joinTextRuns } from './text-runs.ts'

type TextLook = StyleProp<TextStyle> | ((state: HozoPressableState) => StyleProp<TextStyle>)

export interface HozoTextRunProps {
  /** The empty `Text` the compiler built for this element's strings. */
  text: ReactElement<{ style?: TextLook; children?: ReactNode }>
  /** Text styles an enclosing owner hands its label at run time. They go under the element's own. */
  style?: TextLook
  children?: ReactNode
}

/** `under`, then `over`, keeping whichever is a function of the press state one. */
function layered(under: TextLook, over: TextLook): TextLook {
  if (typeof under !== 'function' && typeof over !== 'function') return [under, over]
  return (state) => [
    typeof under === 'function' ? under(state) : under,
    typeof over === 'function' ? over(state) : over,
  ]
}

/**
 * Strings and expressions side by side in something that is not a `Text`:
 * `<Pressable>Pressed {count} times</Pressable>`. React Native draws text
 * only inside a `Text`, and the compiler cannot tell whether `{count}` is a
 * number or an icon. Here the answer is simply available: neighbouring
 * strings and numbers share one `Text`, so they are one line with the spaces
 * the author wrote, and an element keeps its own place between them (#2779).
 */
export function HozoTextRun({ text, style, children }: HozoTextRunProps): ReactNode {
  let runs = 0
  return joinTextRuns(children).map((child) => {
    if (typeof child !== 'string') return child
    const key = `text-${runs++}`
    return style === undefined
      ? cloneElement(text, { key }, child)
      : cloneElement(text, { key, style: layered(style, text.props.style) }, child)
  })
}

/** An owner that styles its direct label `Text` styles this one too. */
HozoTextRun.hozoLabelText = true

const isText = (child: unknown): child is string | number =>
  typeof child === 'string' || typeof child === 'number'

/**
 * An expression on its own in something that is not a `Text`:
 * `<Pressable>{label}</Pressable>`. The compiler cannot tell a label from an
 * icon, and React Native draws no text here, so the text is put in what `text` makes.
 *
 * Anything without text of its own comes back as it was given, not copied:
 * most of what passes here is `{children}`, and a parent may count them, space
 * them or read their keys. Neighbouring strings and numbers share one `Text`.
 * A function is the exception: what it returns is known only once it is called.
 */
export function hozoLooseText<T>(children: T, text: () => HozoTextRunProps['text']): T | ReactNode {
  if (isText(children))
    return isBlankText(String(children)) ? null : cloneElement(text(), undefined, children)
  if (Array.isArray(children)) return looseList(children, text)
  if (typeof children === 'function') return looseResult(children as RenderFunction, text) as T
  if (isValidElement<{ children?: ReactNode }>(children) && children.type === Fragment) {
    const given = children.props.children
    const drawn = hozoLooseText(given, text)
    return drawn === given ? children : <Fragment key={children.key}>{drawn}</Fragment>
  }
  return children
}

/**
 * Props an element is spread, with what `draw` makes of the children among
 * them: text put in a `Text`, or something the compiler writes around them.
 * They are the same props when that leaves the children as they were.
 */
export function hozoSpreadChildren<P>(props: P, draw: (children: ReactNode) => ReactNode): P {
  const given = (props as { children?: ReactNode } | null | undefined)?.children
  const children = draw(given)
  return children === given ? props : { ...props, children }
}

type RenderFunction = (...state: unknown[]) => ReactNode

/** A `Pressable`'s function child, whose text is known once it is called. */
function looseResult(render: RenderFunction, text: () => HozoTextRunProps['text']): RenderFunction {
  return (...state) => hozoLooseText(render(...state), text)
}

function looseList(
  children: readonly ReactNode[],
  text: () => HozoTextRunProps['text'],
): readonly ReactNode[] {
  let changed = false
  const out: ReactNode[] = []
  let run = ''
  let runs = 0
  const flush = () => {
    if (!isBlankText(run)) out.push(cloneElement(text(), { key: `text-${runs++}` }, run))
    run = ''
  }
  for (const child of children) {
    if (isText(child)) {
      run += child
      changed = true
      continue
    }
    // Nothing is drawn for these, so the text on both sides is one run.
    if (run !== '' && (child == null || typeof child === 'boolean')) continue
    flush()
    const drawn = hozoLooseText(child, text)
    if (drawn !== child) changed = true
    out.push(drawn)
  }
  flush()
  return changed ? out : children
}
