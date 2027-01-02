// The Web half of the box around the drawing. Its own element, because the
// uncompiled `View` of `@hozo/primitives` does not pass `aria-hidden` on.

import type { HiddenBoxProps } from './lanes.tsx'

export function HiddenBox({ width, minHeight, children }: HiddenBoxProps) {
  return (
    <div
      aria-hidden="true"
      style={{ position: 'relative', flexShrink: 0, alignSelf: 'stretch', width, minHeight }}
    >
      {children}
    </div>
  )
}
