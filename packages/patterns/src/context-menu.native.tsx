/**
 * A menu for a region, on React Native (#2657).
 *
 * Asked for with a long press, the gesture a phone uses for "more about
 * this". A screen reader is offered the same thing as the platform's
 * long-press action, named after the menu, so VoiceOver lists it under
 * Actions and TalkBack under its actions menu -- a reader does not have to
 * know the gesture is there. The menu opens as `Menu`'s does, a sheet
 * against the bottom edge in a modal, because a finger has no pointer
 * position worth anchoring to and the sheet is where the thumb already is.
 *
 * The region keeps its own role and children; this wraps it in a pressable
 * only for the long press. A tap passes through to nothing, so a region that
 * also does something on tap should handle that inside itself.
 */

import { hozoTextChildren, useHozoMessage } from '@hozo/behaviors'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { useHozoProvidedSafeArea } from '@hozo/engine/generated/safe-area'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useState } from 'react'
import { Modal, type StyleProp, Text, type TextStyle, View, type ViewStyle } from 'react-native'
import type { HozoMenuItem } from './menu.native.tsx'
import { type InteractionState, Pressable } from './pressable.native.tsx'
import { insetPadding } from './safe-area-padding.native.ts'
import { PatternScrollContainer } from './scroll-container.native.tsx'
import {
  type MenuItemSlotFacts,
  menuItemSlotConstants,
  nonControlSlotConstants as nonControlSlotFacts,
} from './slot-facts.native.ts'
import { splitTextStyle, wholeText } from './text-style.native.ts'

type Style = StyleProp<ViewStyle | TextStyle>
type ItemState = InteractionState & MenuItemSlotFacts

export interface HozoContextMenuProps {
  children?: ReactNode
  items: readonly HozoMenuItem[]
  /** The menu's name, and the name of the action a screen reader offers. */
  accessibilityLabel?: string
  className?: string
  menuClassName?: string
  itemClassName?: string
  /** After the class list, as every pattern's `*Style` prop is. */
  style?: Style
}

export function HozoContextMenu({
  children,
  items,
  accessibilityLabel,
  className,
  menuClassName,
  itemClassName,
  style,
}: HozoContextMenuProps) {
  const [open, setOpen] = useState(false)
  const insets = useHozoProvidedSafeArea()
  const [rootBox, rootText] = splitTextStyle([
    hozoClasses(className, nonControlSlotFacts),
    hozoAuthoredStyle(style),
  ])
  const [menuBox, menuText] = splitTextStyle([
    rootText,
    hozoClasses(menuClassName, nonControlSlotFacts),
  ])
  const itemLook = (interaction: InteractionState, disabled?: boolean) => {
    const facts = {
      ...interaction,
      ...menuItemSlotConstants,
      'aria-disabled': Boolean(disabled),
    } satisfies ItemState
    return splitTextStyle([menuText, hozoClasses(itemClassName, facts)])
  }
  const select = (at: number) => {
    if (items[at]?.disabled) return
    items[at]?.onSelect?.()
    setOpen(false)
  }
  const asked = items.length > 0
  const message = useHozoMessage()
  const words = wholeText(children)

  return (
    <Pressable
      style={rootBox}
      onLongPress={asked ? () => setOpen(true) : undefined}
      accessibilityActions={
        asked
          ? [
              {
                name: 'longpress',
                label: message('hozo.contextMenu.actions', {}, accessibilityLabel),
              },
            ]
          : undefined
      }
      onAccessibilityAction={(event) => {
        if (asked && event.nativeEvent.actionName === 'longpress') setOpen(true)
      }}
    >
      {words === undefined ? (
        hozoTextChildren(children, rootText)
      ) : (
        <Text style={rootText}>{words}</Text>
      )}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          // Always something left of it to press, over the longest menu.
          style={{ flex: 1, minHeight: insets.top + 48 }}
          onPress={() => setOpen(false)}
        />
        {/* Scrolls: a menu taller than the screen had items nothing could reach. */}
        <PatternScrollContainer
          enabled
          accessibilityViewIsModal
          accessibilityRole="menu"
          accessibilityLabel={accessibilityLabel}
          style={[menuBox, insetPadding(menuBox, insets, ['left', 'right'])]}
        >
          {items.map((item, at) => (
            <Pressable
              // biome-ignore lint/suspicious/noArrayIndexKey: position is the identity here, as in Menu
              key={`item-${at}`}
              accessibilityRole="menuitem"
              accessibilityState={{ disabled: item.disabled }}
              disabled={item.disabled}
              style={(interaction) => itemLook(interaction, item.disabled)[0]}
              onPress={() => select(at)}
            >
              {(interaction) => (
                <Text style={itemLook(interaction, item.disabled)[1]}>{item.label}</Text>
              )}
            </Pressable>
          ))}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ height: insets.bottom }}
          />
        </PatternScrollContainer>
      </Modal>
    </Pressable>
  )
}

export { HozoContextMenu as ContextMenu, type HozoContextMenuProps as ContextMenuProps }
