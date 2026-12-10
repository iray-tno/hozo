import {
  DismissableLayer,
  FloatingPositioner,
  isTypeaheadKey,
  nextIndex,
  nextSearch,
  type RovingKey,
  searchIndex,
  tabStops,
} from '@hozo/behaviors'
import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

export interface HozoMenuItem {
  label: string
  onSelect?: () => void
  disabled?: boolean
}

export interface HozoMenuProps {
  /** The button that opens the menu. */
  trigger: ReactNode
  items: readonly HozoMenuItem[]
  /** The menu's accessible name. Defaults to the button's own. */
  accessibilityLabel?: string
  /**
   * Open on mount, as `Popover`'s and `Tooltip`'s are, with the first item
   * that can be chosen active. For a screen that starts with the menu showing,
   * and for an audit that has to read the menu rather than its button.
   */
  defaultOpen?: boolean
  className?: string
  triggerClassName?: string
  menuClassName?: string
  itemClassName?: string
}

export function HozoMenu({
  trigger,
  items,
  accessibilityLabel,
  defaultOpen = false,
  className,
  triggerClassName,
  menuClassName,
  itemClassName,
}: HozoMenuProps) {
  const base = useId()
  const [open, setOpen] = useState<'first' | 'last' | null>(defaultOpen ? 'first' : null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const close = useCallback((restore = true) => {
    setOpen(null)
    if (restore) triggerRef.current?.focus()
  }, [])

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen('first')
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen('last')
    }
  }

  return (
    <div className={className}>
      <button
        data-hozo-pressable=""
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open !== null}
        aria-controls={open ? `${base}-menu` : undefined}
        className={triggerClassName}
        onClick={() => (open ? close() : setOpen('first'))}
        onKeyDown={onTriggerKeyDown}
      >
        {trigger}
      </button>
      {open ? (
        <MenuPopup
          id={`${base}-menu`}
          items={items}
          from={open}
          anchorRef={triggerRef}
          accessibilityLabel={accessibilityLabel}
          menuClassName={menuClassName}
          itemClassName={itemClassName}
          onClose={close}
        />
      ) : null}
    </div>
  )
}

/**
 * The open menu: positioned against an anchor, focus on its active item,
 * arrows and typeahead moving that, Enter and Space choosing it, Escape and
 * Tab and a click outside closing it. Shared with `ContextMenu`, whose
 * anchor is where the pointer was rather than a button.
 *
 * @internal
 */
export function MenuPopup({
  id,
  items,
  from,
  anchorRef,
  placement = 'bottom-start',
  accessibilityLabel,
  menuClassName,
  itemClassName,
  onClose,
}: {
  id: string
  items: readonly HozoMenuItem[]
  /** Which end the active item starts at. */
  from: 'first' | 'last'
  anchorRef: RefObject<HTMLElement | null>
  placement?: 'bottom-start' | 'right-start'
  accessibilityLabel?: string
  menuClassName?: string
  itemClassName?: string
  /** `restore` is false when focus already went somewhere by itself. */
  onClose: (restore?: boolean) => void
}) {
  const disabled = items.flatMap((item, at) => (item.disabled ? [at] : []))
  const labels = items.map((item) => item.label)
  const [active, setActive] = useState(() => {
    const step = from === 'first' ? 1 : -1
    let index = from === 'first' ? 0 : items.length - 1
    while (index >= 0 && index < items.length && disabled.includes(index)) index += step
    return index >= 0 && index < items.length ? index : 0
  })
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const search = useRef({ text: '', at: 0 })

  const select = (at: number) => {
    if (items[at]?.disabled) return
    items[at]?.onSelect?.()
    onClose()
  }

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault()
      onClose()
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      select(active)
      return
    }

    const moved = nextIndex(event.key as RovingKey, {
      count: items.length,
      active,
      orientation: 'vertical',
      disabled,
    })
    if (moved !== null) {
      event.preventDefault()
      setActive(moved)
      return
    }

    if (isTypeaheadKey(event.key, search.current.text !== '')) {
      const now = Date.now()
      const text = nextSearch(search.current.text, event.key, now - search.current.at)
      search.current = { text, at: now }
      const found = searchIndex(text, { labels, active, disabled })
      if (found !== null) {
        event.preventDefault()
        setActive(found)
      }
    }
  }

  const stops = tabStops({ count: items.length, active, disabled })

  return (
    <FloatingPositioner
      topLayer
      anchorRef={anchorRef}
      placement={placement}
      offset={4}
      flip
      shift
      className="z-50"
    >
      {(position) => (
        <>
          <MenuItemFocus
            ready={position !== null && !position.referenceHidden}
            active={active}
            itemRefs={itemRefs}
          />
          <DismissableLayer onDismiss={() => onClose(false)}>
            <div
              role="menu"
              id={id}
              aria-label={accessibilityLabel}
              className={menuClassName}
              onKeyDown={onMenuKeyDown}
            >
              {items.map((item, at) => (
                <div
                  // Identified by position and nothing else: `defaultIndex`,
                  // `onKeyDown(event, at)` and the roving `tabIndex` are all indices. A key
                  // derived from anything else would be a second identity disagreeing with
                  // the first -- which is the bug `option-key.ts` fixes for the two
                  // components that select by value instead.
                  // biome-ignore lint/suspicious/noArrayIndexKey: position is the identity here
                  key={`item-${at}`}
                  ref={(node) => {
                    itemRefs.current[at] = node
                  }}
                  role="menuitem"
                  data-hozo-pressable=""
                  aria-disabled={item.disabled || undefined}
                  tabIndex={stops[at]}
                  className={itemClassName}
                  onClick={() => select(at)}
                >
                  {item.label}
                </div>
              ))}
            </div>
          </DismissableLayer>
        </>
      )}
    </FloatingPositioner>
  )
}

/** Positioning initially hides the popup. Focusing before that commit is a
 * no-op in browsers. Observe readiness, not every geometry update, so a
 * resize never steals focus back from a caller or another item. */
function MenuItemFocus({
  ready,
  active,
  itemRefs,
}: {
  ready: boolean
  active: number
  itemRefs: RefObject<(HTMLDivElement | null)[]>
}) {
  useEffect(() => {
    if (ready) itemRefs.current[active]?.focus()
  }, [ready, active, itemRefs])
  return null
}

export { HozoMenu as Menu, type HozoMenuItem as MenuItem, type HozoMenuProps as MenuProps }
