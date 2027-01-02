/**
 * A password field that can show what was typed (#2931).
 *
 * The button's name says what a press does, "Show password" or "Hide
 * password". It has no pressed state as well: a reader would then say "Hide
 * password, pressed", which means the opposite of what it says.
 *
 * Spelling is not checked. While the password is shown the field is plain
 * text, and some browsers send plain text away to check it.
 */

import { hozoBaseMessages, useHozoI18n } from '@hozo/core'
import { hozoFieldButtonProps, useJoinedRef, usePasswordReveal } from '@hozo/form'
import { HozoIconButton as IconButton } from './icon-button.tsx'
import { type HozoInputProps, HozoInput as Input } from './input.tsx'
import { HozoInputGroup as InputGroup, HozoInputGroupEnd as InputGroupEnd } from './input-group.tsx'
import { EYE, EYE_OFF } from './marks.tsx'

export interface HozoPasswordInputProps
  extends Omit<HozoInputProps, 'multiline' | 'secureTextEntry' | 'className'> {
  /** Added to the box: its width, its margin. */
  className?: string
}

export function HozoPasswordInput({
  ref,
  className,
  disabled,
  autoCapitalize = 'none',
  ...rest
}: HozoPasswordInputProps) {
  const { translate } = useHozoI18n()
  const say = (key: 'hozo.passwordInput.showLabel' | 'hozo.passwordInput.hideLabel') =>
    translate ? translate(key, {}, hozoBaseMessages[key]) : hozoBaseMessages[key]
  const { field, shown, toggle } = usePasswordReveal()
  const joined = useJoinedRef(field, ref as never)
  const marker = { 'data-password-field': '' }
  return (
    <InputGroup className={className}>
      <Input
        autoCorrect={false}
        spellCheck={false}
        {...rest}
        {...marker}
        ref={joined as never}
        autoCapitalize={autoCapitalize}
        disabled={disabled}
        secureTextEntry={!shown}
      />
      <InputGroupEnd>
        <IconButton
          {...hozoFieldButtonProps}
          tone="quiet"
          size="sm"
          disabled={disabled}
          accessibilityLabel={say(
            shown ? 'hozo.passwordInput.hideLabel' : 'hozo.passwordInput.showLabel',
          )}
          // What a press does, as the name says.
          icon={shown ? EYE_OFF : EYE}
          onPress={toggle}
        />
      </InputGroupEnd>
    </InputGroup>
  )
}

export { HozoPasswordInput as PasswordInput, type HozoPasswordInputProps as PasswordInputProps }
