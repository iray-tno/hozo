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
import { HozoButton as Button } from './button.tsx'
import { type HozoInputProps, HozoInput as Input } from './input.tsx'
import { HozoInputGroup as InputGroup, HozoInputGroupEnd as InputGroupEnd } from './input-group.tsx'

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
  const say = (
    key:
      | 'hozo.passwordInput.show'
      | 'hozo.passwordInput.showLabel'
      | 'hozo.passwordInput.hide'
      | 'hozo.passwordInput.hideLabel',
  ) => (translate ? translate(key, {}, hozoBaseMessages[key]) : hozoBaseMessages[key])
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
        <Button
          {...hozoFieldButtonProps}
          tone="quiet"
          size="sm"
          disabled={disabled}
          accessibilityLabel={say(
            shown ? 'hozo.passwordInput.hideLabel' : 'hozo.passwordInput.showLabel',
          )}
          onPress={toggle}
        >
          {say(shown ? 'hozo.passwordInput.hide' : 'hozo.passwordInput.show')}
        </Button>
      </InputGroupEnd>
    </InputGroup>
  )
}

export { HozoPasswordInput as PasswordInput, type HozoPasswordInputProps as PasswordInputProps }
