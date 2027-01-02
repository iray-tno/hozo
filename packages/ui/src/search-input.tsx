/**
 * A search field with a magnifier and a clear button (#2931).
 *
 * `role="searchbox"` on a text field rather than `type="search"`: a reader
 * hears the same thing, and the browser adds no clear button of its own beside
 * this one. The keyboard's return key says "search" on both platforms.
 *
 * Escape clears a field with text in it and goes no further, so it does not
 * also close a dialog around the field; with nothing to clear, it does.
 */

import { hozoBaseMessages, useHozoI18n, View } from '@hozo/core'
import { hozoFieldButtonProps, hozoFieldKey, useJoinedRef } from '@hozo/form'
import { useRef, useState } from 'react'
import { type HozoButtonIcon, sizedIcon } from './button-icon.tsx'
import { HozoIconButton as IconButton } from './icon-button.tsx'
import { type HozoInputProps, HozoInput as Input } from './input.tsx'
import {
  InputGroupBox,
  HozoInputGroupEnd as InputGroupEnd,
  HozoInputGroupStart as InputGroupStart,
} from './input-group.tsx'
import { CLOSE, SEARCH } from './marks.tsx'

export interface HozoSearchInputProps
  extends Omit<
    HozoInputProps,
    | 'multiline'
    | 'className'
    | 'value'
    | 'defaultValue'
    | 'onChangeText'
    | 'onSubmitEditing'
    | 'onKeyPress'
    | 'role'
  > {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Enter, or the keyboard's search key. Not the Enter an IME takes. */
  onSearch?: (value: string) => void
  /**
   * At the start of the field: a magnifier. Another one, or `false` for none.
   * Hidden from readers.
   */
  icon?: HozoButtonIcon | false | null
  /** Added to the box: its width, its margin. */
  className?: string
}

export function HozoSearchInput({
  ref,
  value,
  defaultValue = '',
  onValueChange,
  onSearch,
  icon = SEARCH,
  className,
  disabled,
  accessibilityLabel,
  ...rest
}: HozoSearchInputProps) {
  const { translate } = useHozoI18n()
  const [own, setOwn] = useState(defaultValue)
  const text = value ?? own
  const field = useRef<{ focus(): void } | null>(null)
  const joined = useJoinedRef(field, ref as never)

  const change = (next: string) => {
    if (value === undefined) setOwn(next)
    onValueChange?.(next)
  }
  const clearWord = translate
    ? translate('hozo.searchInput.clear', {}, hozoBaseMessages['hozo.searchInput.clear'])
    : hozoBaseMessages['hozo.searchInput.clear']
  const named = hozoBaseMessages['hozo.searchInput.clearLabel'].replace(
    '{label}',
    accessibilityLabel ?? '',
  )
  const clearName = !accessibilityLabel
    ? clearWord
    : translate
      ? translate('hozo.searchInput.clearLabel', { label: accessibilityLabel }, named)
      : named

  return (
    // As tall as with its button, so the first letter typed does not move what is
    // below.
    <InputGroupBox tall className={className}>
      {icon ? (
        <InputGroupStart className="text-hozo-text-muted">
          <View aria-hidden>{sizedIcon(icon, 18)}</View>
        </InputGroupStart>
      ) : null}
      <Input
        inputMode="search"
        returnKeyType="search"
        autoCorrect={false}
        {...rest}
        ref={joined as never}
        role="searchbox"
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        value={text}
        onChangeText={change}
        // The event's text, not `text`: a phone's keyboard may correct the word
        // as it submits, before this component has rendered the correction.
        onSubmitEditing={(event) => onSearch?.(event.nativeEvent.text)}
        onKeyPress={(event) => {
          if (text === '' || hozoFieldKey(event) !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          change('')
        }}
      />
      {text === '' || disabled ? null : (
        <InputGroupEnd>
          <IconButton
            {...hozoFieldButtonProps}
            tone="quiet"
            size="sm"
            accessibilityLabel={clearName}
            icon={CLOSE}
            onPress={() => {
              change('')
              // The button goes away with the text, and focus with it.
              field.current?.focus()
            }}
          />
        </InputGroupEnd>
      )}
    </InputGroupBox>
  )
}

export { HozoSearchInput as SearchInput, type HozoSearchInputProps as SearchInputProps }
