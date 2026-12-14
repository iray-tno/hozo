import { cloneElement, type ReactElement, type ReactNode } from 'react'
import type { StyleProp, TextStyle } from 'react-native'
import type { HozoPressableState } from './pressable.native.tsx'
import { joinTextRuns } from './text-runs.ts'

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
