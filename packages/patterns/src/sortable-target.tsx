// Something a sortable row is dropped on rather than into, Web half (RFC 023
// §10): a folder, a trash can. To the list whose row is dragged it is one
// more list in the scope, which never has rows or shows room for one.

import type { SortableDrop } from '@hozo/behaviors'
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { SortableScopeContext } from './sortable-scope.tsx'

export interface SortableTargetProps {
  /** Names it in its `SortableScope`, apart from every list there. */
  id: string
  /** Names it in what is announced: "{label} dropped on Trash". */
  accessibilityLabel: string
  /** A row was dropped on it. Leave the items unchanged to refuse. */
  onDrop: (drop: SortableDrop) => void
  /** `over` is true while a row is held over it, or was taken there by key. */
  children?: ReactNode | ((state: { over: boolean }) => ReactNode)
  /** Takes nothing. */
  disabled?: boolean
  /** For React Native; the Web finds what it scrolls in itself. */
  scrollRef?: RefObject<HTMLElement | null>
  className?: string
  style?: CSSProperties
}

export function SortableTarget({
  id,
  accessibilityLabel,
  onDrop,
  children,
  disabled = false,
  className,
  style,
}: SortableTargetProps) {
  const scope = useContext(SortableScopeContext)
  if (!scope) throw new Error('SortableTarget must be rendered inside a SortableScope')
  const host = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const live = useRef({ accessibilityLabel, onDrop, disabled })
  live.current = { accessibilityLabel, onDrop, disabled }
  useEffect(
    () =>
      scope.join({
        id,
        get element() {
          return host.current as HTMLElement
        },
        label: () => live.current.accessibilityLabel,
        layout: () => 'vertical',
        target: (drop) => live.current.onDrop(drop),
        disabled: () => live.current.disabled,
        measure: () => [],
        makeRoom: (room) => setOver(room !== undefined),
        expect: () => {},
      }),
    [id, scope],
  )
  return (
    <div
      ref={host}
      role="group"
      aria-label={accessibilityLabel}
      data-over={over ? '' : undefined}
      className={className}
      style={style}
    >
      {typeof children === 'function' ? children({ over }) : children}
    </div>
  )
}
