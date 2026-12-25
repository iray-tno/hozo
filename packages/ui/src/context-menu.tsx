/**
 * A context menu with a look (#2657), wearing `@hozo/patterns`.
 *
 * The pattern decides how it is asked for -- a right-click, Shift+F10 or the
 * Menu key on the Web, a long press or a screen reader's long-press action
 * on React Native -- and opens the same menu `Menu` does. This file draws
 * that menu with `Menu`'s panel and items, written out again for the reason
 * `menu.tsx` gives: two literals a compiler can read are clearer than one
 * shared string that looks like one thing.
 *
 * The region keeps whatever look the caller gives it; a context menu says
 * nothing about the thing it belongs to.
 */

import { ContextMenu as ContextMenuPattern, type ContextMenuProps } from '@hozo/patterns'

export type HozoContextMenuProps = Omit<ContextMenuProps, 'menuClassName' | 'itemClassName'>

const panel =
  'flex flex-col gap-1 min-w-40 rounded-hozo-surface border border-hozo-border bg-hozo-surface text-hozo-text-body p-1 shadow-hozo-surface'

const item =
  'cursor-pointer rounded-hozo-control px-3 py-2 text-start text-sm text-hozo-text hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-disabled:text-hozo-text-subtle aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent web:forced-colors:aria-disabled:text-[GrayText]'

function StyledContextMenu(props: HozoContextMenuProps) {
  return <ContextMenuPattern {...props} menuClassName={panel} itemClassName={item} />
}

export {
  type HozoContextMenuProps as ContextMenuProps,
  StyledContextMenu as ContextMenu,
  StyledContextMenu as HozoContextMenu,
}
