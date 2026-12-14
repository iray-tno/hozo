// Something a sortable row is dropped on rather than into, Native half (RFC
// 023 §10). See the Web half; a screen reader reaches it through the "Drop on
// {target}" action that each row's handle offers.

import { hozoTextChildren, type SortableDrop } from '@hozo/behaviors'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, type RefObject, useContext, useEffect, useRef, useState } from 'react'
import { type StyleProp, View, type ViewStyle } from 'react-native'
import { SortableScopeContext } from './sortable-scope.native.tsx'
import type { ScrollHost, ViewHost } from './sortable-scroll.native.ts'

export interface SortableTargetProps {
  /** Names it in its `SortableScope`, apart from every list there. */
  id: string
  /** Names it in what is announced: "{label} dropped on Trash". */
  accessibilityLabel: string
  /** A row was dropped on it. Leave the items unchanged to refuse. */
  onDrop: (drop: SortableDrop) => void
  /** `over` is true while a row is held over it. */
  children?: ReactNode | ((state: { over: boolean }) => ReactNode)
  /** Takes nothing. */
  disabled?: boolean
  /** The ScrollView it is in, if a drag can scroll that: a list's `scrollRef`. */
  scrollRef?: RefObject<ScrollHost | null>
  className?: string
  style?: StyleProp<ViewStyle>
}

const NOWHERE = { x: 0, y: 0 }

export function SortableTarget({
  id,
  accessibilityLabel,
  onDrop,
  children,
  disabled = false,
  scrollRef,
  className,
  style,
}: SortableTargetProps) {
  const scope = useContext(SortableScopeContext)
  if (!scope) throw new Error('SortableTarget must be rendered inside a SortableScope')
  const host = useRef<ViewHost>(null)
  const [over, setOver] = useState(false)
  const live = useRef({ id, accessibilityLabel, onDrop, disabled })
  live.current = { id, accessibilityLabel, onDrop, disabled }
  const { join, changed } = scope
  useEffect(
    () =>
      join({
        id: () => live.current.id,
        label: () => live.current.accessibilityLabel,
        layout: () => 'vertical',
        target: (drop) => live.current.onDrop(drop),
        disabled: () => live.current.disabled,
        host: () => host.current,
        scroller: () => scrollRef?.current,
        rects: () => [],
        start: () => NOWHERE,
        makeRoom: (room) => setOver(room !== undefined),
        expect: () => {},
      }),
    [join, scrollRef],
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: what the rows' actions say
  useEffect(() => changed(), [changed, accessibilityLabel, disabled])
  return (
    <View
      ref={host}
      collapsable={false}
      style={[className ? hozoClasses(className) : undefined, hozoAuthoredStyle(style)]}
    >
      {hozoTextChildren(typeof children === 'function' ? children({ over }) : children)}
    </View>
  )
}
