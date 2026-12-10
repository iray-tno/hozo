/**
 * A menu for a region, opened where it was asked for (#2657).
 *
 * WAI-ARIA has no context-menu role: what opens is an ordinary `menu`, the
 * same one `Menu` opens, with its arrows, typeahead, Enter, Escape and focus.
 * What differs is how it is asked for and where it appears.
 *
 * - **Asking.** A right-click, a long press on a touch screen (both arrive as
 *   `contextmenu`), or -- from the keyboard, inside the region -- Shift+F10
 *   or the Menu key, which are what a desktop's own context menus answer.
 *   The region is otherwise left alone: it is not made focusable or given a
 *   role, because it is usually a list row or a canvas with its own.
 * - **Where.** At the pointer, through a zero-size anchor placed there. From
 *   the keyboard there is no pointer, so the menu opens at the corner of the
 *   element that has focus.
 *
 * Closing puts focus back where it was. A context menu is a shortcut and
 * never the only way to an action: the same actions belong somewhere a
 * person who does not know to right-click can find them.
 */

import { type KeyboardEvent, type MouseEvent, type ReactNode, useId, useRef, useState } from 'react'
import { type HozoMenuItem, MenuPopup } from './menu.tsx'

export interface HozoContextMenuProps {
  /** The region the menu belongs to. */
  children?: ReactNode
  items: readonly HozoMenuItem[]
  /** The menu's name: "Actions for invoice 1042". */
  accessibilityLabel?: string
  /** The region's wrapper. */
  className?: string
  menuClassName?: string
  itemClassName?: string
}

const anchorStyle = { position: 'fixed', width: 0, height: 0, pointerEvents: 'none' } as const

export function HozoContextMenu({
  children,
  items,
  accessibilityLabel,
  className,
  menuClassName,
  itemClassName,
}: HozoContextMenuProps) {
  const id = useId()
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const anchorRef = useRef<HTMLSpanElement | null>(null)
  const returnTo = useRef<HTMLElement | null>(null)

  const openAt = (x: number, y: number) => {
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setAt({ x, y })
  }
  const close = (restore = true) => {
    setAt(null)
    if (restore) returnTo.current?.focus()
  }

  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    if (items.length === 0) return
    event.preventDefault()
    // A keyboard's Menu key arrives as a contextmenu at 0,0 in some
    // browsers; the keydown below has already opened it at the focus.
    if (at !== null) return
    openAt(event.clientX, event.clientY)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const asked = (event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu'
    if (!asked || items.length === 0 || at !== null) return
    event.preventDefault()
    const target = event.target as HTMLElement
    const box = target.getBoundingClientRect()
    openAt(box.left, box.bottom)
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the region is the caller's; it only listens for the requests a context menu answers.
    <div className={className} onContextMenu={onContextMenu} onKeyDown={onKeyDown}>
      {children}
      {at ? (
        <>
          <span
            ref={anchorRef}
            aria-hidden="true"
            style={{ ...anchorStyle, left: at.x, top: at.y }}
          />
          <MenuPopup
            id={`${id}-menu`}
            items={items}
            from="first"
            anchorRef={anchorRef}
            accessibilityLabel={accessibilityLabel}
            menuClassName={menuClassName}
            itemClassName={itemClassName}
            onClose={close}
          />
        </>
      ) : null}
    </div>
  )
}

export { HozoContextMenu as ContextMenu, type HozoContextMenuProps as ContextMenuProps }
