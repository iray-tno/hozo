import { type HozoDomStyle, hozoDomStyle } from '@hozo/engine'
import {
  type ChangeEvent,
  type ChangeEventHandler,
  createElement,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react'

type InputMode = 'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url'

const INPUT_MODES: Record<string, InputMode> = {
  'number-pad': 'numeric',
  numeric: 'numeric',
  'decimal-pad': 'decimal',
  'email-address': 'email',
  'phone-pad': 'tel',
  url: 'url',
  'web-search': 'search',
}

type DomInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'autoCorrect' | 'children' | 'onChange' | 'onKeyDown' | 'readOnly' | 'size' | 'style' | 'value'
>

export interface HozoTextInputProps extends DomInputProps {
  /** Declared here, because React 19 takes `ref` as an ordinary prop. */
  ref?: Ref<HTMLInputElement | HTMLTextAreaElement>
  children?: ReactNode
  value?: string
  style?: HozoDomStyle
  accessibilityLabel?: string
  accessibilityLanguage?: string
  accessibilityHint?: string
  accessibilityLabelledBy?: string
  testID?: string
  nativeID?: string
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onChangeText?: (text: string) => void
  onKeyPress?: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void
  onSubmitEditing?: (event: { nativeEvent: { text: string } }) => void
  editable?: boolean
  /** React Native uses a boolean; the DOM spells it as "on" / "off". */
  autoCorrect?: boolean
  readOnly?: boolean
  multiline?: boolean
  numberOfLines?: number
  secureTextEntry?: boolean
  keyboardType?: string
  inputMode?: InputMode
  returnKeyType?: string
  blurOnSubmit?: boolean
  placeholderTextColor?: string
  selectionColor?: string
  cursorColor?: string
  keyboardAppearance?: string
  hitSlop?: unknown
  /**
   * React Native's own accessibility vocabulary: a reader's custom actions,
   * and grouping a subtree into one element. The DOM has neither, so they
   * are taken here and dropped (#2676); a Web field answers the keys instead.
   */
  accessible?: boolean
  accessibilityActions?: readonly unknown[]
  onAccessibilityAction?: (event: never) => void
}

/** A value-level TextInput for factories and other code the JSX compiler cannot rewrite. */
export function HozoTextInput({
  ref,
  autoCorrect,
  accessible: _accessible,
  accessibilityActions: _accessibilityActions,
  accessibilityHint,
  accessibilityLabel,
  accessibilityLanguage,
  accessibilityLabelledBy,
  blurOnSubmit,
  cursorColor,
  editable,
  hitSlop: _hitSlop,
  inputMode,
  keyboardAppearance: _keyboardAppearance,
  keyboardType,
  multiline,
  nativeID,
  numberOfLines,
  onChange,
  onAccessibilityAction: _onAccessibilityAction,
  onChangeText,
  onKeyPress,
  onSubmitEditing,
  placeholderTextColor: _placeholderTextColor,
  readOnly,
  returnKeyType,
  secureTextEntry,
  selectionColor,
  style,
  testID,
  value,
  ...props
}: HozoTextInputProps) {
  const change = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onChange?.(event)
    onChangeText?.(event.currentTarget.value)
  }
  const keyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onKeyPress?.(event)
    if (event.key !== 'Enter' || !onSubmitEditing) return
    // An IME takes this Enter to accept a conversion. Safari sends it after the
    // composition has ended, with the key code 229 as the only sign.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (!multiline || blurOnSubmit) {
      onSubmitEditing({ nativeEvent: { text: event.currentTarget.value } })
      if (blurOnSubmit) event.currentTarget.blur()
    }
  }
  const resolvedStyle = hozoDomStyle([
    style,
    cursorColor || selectionColor ? { caretColor: cursorColor ?? selectionColor } : undefined,
  ])
  const shared = {
    ...props,
    autoCorrect: autoCorrect === undefined ? undefined : autoCorrect ? 'on' : 'off',
    // Field hands its Web control an id. Keep it unless nativeID is supplied.
    id: nativeID ?? props.id,
    value,
    readOnly: readOnly ?? (editable === undefined ? undefined : !editable),
    inputMode: inputMode ?? (keyboardType ? INPUT_MODES[keyboardType] : undefined),
    enterKeyHint: returnKeyType as InputHTMLAttributes<HTMLInputElement>['enterKeyHint'],
    style: resolvedStyle,
    'aria-label': accessibilityLabel,
    lang: accessibilityLanguage,
    'aria-description': accessibilityHint,
    'aria-labelledby': accessibilityLabelledBy,
    'data-testid': testID,
    onChange: change,
    onKeyDown: keyDown,
  }
  return createElement(multiline ? 'textarea' : 'input', {
    ...shared,
    ref,
    rows: multiline ? numberOfLines : undefined,
    type: multiline ? undefined : secureTextEntry ? 'password' : props.type,
  })
}
