import { usePressableInteraction } from '@hozo/behaviors/pressable-interaction'
import { hozoSplitTextStyle } from '@hozo/engine'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useEffect } from 'react'
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { ControlIcon } from './control-icon.native.tsx'
import { type PickerButtonClassFacts, pickerButtonClassConstants } from './owner-facts.native.ts'

/** The date/time picker buttons share the same real Web button owner,
 * not subtly different interpretations of interaction and text styles.
 * Only triggers supply expanded: Done has no expansion state to announce.
 * This leaf also keeps pointer/focus updates out of their Calendar render. */
export function PickerButton({
  children,
  icon,
  className,
  hozoButtonStyle,
  style,
  textStyle,
  inheritedTextStyle,
  dataFacts,
  expanded,
  disabled = false,
  accessibilityLabel,
  accessibilityValue,
  onPress,
}: {
  /** The words. An arrow has an icon alone, and a label. */
  children?: string
  icon?: ReactNode
  className?: string
  hozoButtonStyle?: (
    state: PickerButtonClassFacts & Readonly<Record<`data-${string}`, boolean>>,
  ) => StyleProp<ViewStyle | TextStyle>
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  inheritedTextStyle?: StyleProp<TextStyle>
  /** Normalized data presence/equality predicates supplied only by the actual owner. */
  dataFacts?: Readonly<Record<`data-${string}`, boolean>>
  expanded?: boolean
  disabled?: boolean
  accessibilityLabel?: string
  accessibilityValue?: { text: string }
  onPress: () => void
}) {
  const { state, handlers } = usePressableInteraction({ focusVisible: true })
  useEffect(() => {
    if (disabled) {
      handlers.blur()
      handlers.pressOut()
    }
  }, [disabled, handlers])
  const facts = {
    ...pickerButtonClassConstants,
    ...dataFacts,
    ...state,
    disabled,
    enabled: !disabled,
    pressed: !disabled && state.pressed,
    focused: !disabled && state.focused,
    focusVisible: !disabled && state.focusVisible,
    'aria-expanded': expanded ?? false,
  } satisfies PickerButtonClassFacts
  const [box, text] = hozoSplitTextStyle(
    StyleSheet.flatten([
      hozoButtonStyle ? hozoButtonStyle(facts) : hozoClasses(className, facts),
      hozoAuthoredStyle(style),
    ]) ?? {},
  )
  const look = [inheritedTextStyle, text as TextStyle, textStyle]
  const mark = icon ? <ControlIcon style={look}>{icon}</ControlIcon> : null
  const words = children === undefined ? null : <Text style={look}>{children}</Text>
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue}
      accessibilityState={expanded === undefined ? { disabled } : { expanded, disabled }}
      disabled={disabled}
      style={box as ViewStyle}
      onPress={() => {
        if (!disabled) onPress()
      }}
      onHoverIn={handlers.hoverIn}
      onHoverOut={handlers.hoverOut}
      onFocus={() => {
        if (!disabled) handlers.focus()
      }}
      onBlur={handlers.blur}
      onPressIn={() => {
        if (!disabled) handlers.pressIn()
      }}
      onPressOut={handlers.pressOut}
      onPointerDown={handlers.pointerDown}
      onKeyDown={handlers.keyDown}
    >
      {mark && words ? (
        <>
          {mark}
          {words}
        </>
      ) : (
        (mark ?? words)
      )}
    </Pressable>
  )
}
