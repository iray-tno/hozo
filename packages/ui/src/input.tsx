/**
 * A text field with a look, wrapping the `TextInput` primitive.
 *
 * The one `Field` was missing. A field wires a label, a description and an
 * error to a control it does not supply, so until now an application using
 * both had to write the control's class list itself -- which is the styling
 * this package exists to have already done, and which the demo's story was
 * doing by hand.
 *
 * No independent state, as ever (#638 §2): `multiline`, `value`, `onChangeText` and
 * the rest belong to the primitive and pass straight through, including the
 * `id`, `aria-describedby`, `aria-invalid` and `aria-required` a `Field`
 * hands its child.
 *
 * ## `aria-invalid` styles it, and TypeScript does not
 *
 * The error border comes from `aria-[invalid=true]:border-hozo-danger` rather than
 * from an `invalid` prop. A `Field` already puts that attribute on its
 * control, so the two agree by construction; an `invalid` prop would be a
 * second source of truth that can disagree with the first, and the disagreement
 * would be a control that looks fine and announces itself as wrong.
 */

import { cx } from '@hozo/core'
import { useInputGroupField } from '@hozo/form'
import { TextInput, type TextInputProps } from '@hozo/primitives'

export interface HozoInputProps extends TextInputProps {
  /**
   * A textarea rather than a single line.
   *
   * The primitive's own prop, named here only so the height that goes with
   * it can be. A multiline input with one line's height is the shape people
   * report as a bug.
   */
  multiline?: boolean
}

/**
 * A literal inside `cx` lets the compiler keep the library's state styles
 * static even when the caller adds a dynamic className, just like Button.
 * Each branch has its own literal: Web needs a statically known `multiline`
 * to choose textarea rather than input. Named props below supply the real
 * state drivers rather than guessing from `rest`.
 *
 * No drag-to-resize handle on either platform: `resize-none` removes the
 * browser handle and asks for what RN already does. `resize-y` is still
 * refused on Native, not silently ignored. Use TextArea for measured growth.
 * The disabled cursor is `auto`, the same portable choice as Button; RN
 * cannot express `not-allowed`.
 *
 * Inside an `InputGroup` the field draws no border, ring or background: the
 * group does, from what this reports to it (#2930).
 */
export function HozoInput({
  multiline,
  className,
  disabled,
  editable,
  readOnly,
  'aria-invalid': invalid,
  ref,
  onFocus,
  onBlur,
  ...rest
}: HozoInputProps) {
  const field = useInputGroupField({
    ref,
    invalid: invalid === true || invalid === 'true',
    disabled: disabled === true || editable === false,
    onFocus,
    onBlur,
  })
  if (field.inGroup && multiline === true) {
    return (
      <TextInput
        {...rest}
        ref={field.ref}
        onFocus={field.onFocus}
        onBlur={field.onBlur}
        multiline={true}
        disabled={disabled}
        editable={editable}
        readOnly={readOnly}
        aria-invalid={invalid}
        className={cx(
          'min-w-0 flex-1 border-0 bg-transparent px-3 py-2 text-sm text-hozo-text placeholder:text-hozo-text-subtle outline-none disabled:text-hozo-text-subtle disabled:cursor-not-allowed resize-none min-h-24',
          className,
        )}
      />
    )
  }
  if (field.inGroup) {
    return (
      <TextInput
        {...rest}
        ref={field.ref}
        onFocus={field.onFocus}
        onBlur={field.onBlur}
        multiline={false}
        disabled={disabled}
        editable={editable}
        readOnly={readOnly}
        aria-invalid={invalid}
        className={cx(
          'min-w-0 flex-1 border-0 bg-transparent px-3 py-2 text-sm text-hozo-text placeholder:text-hozo-text-subtle outline-none disabled:text-hozo-text-subtle disabled:cursor-not-allowed resize-none',
          className,
        )}
      />
    )
  }
  if (multiline === true) {
    return (
      <TextInput
        {...rest}
        ref={ref}
        onFocus={onFocus}
        onBlur={onBlur}
        multiline={true}
        disabled={disabled}
        editable={editable}
        readOnly={readOnly}
        aria-invalid={invalid}
        className={cx(
          'w-full rounded-hozo-control border bg-hozo-surface px-3 py-2 text-sm text-hozo-text border-hozo-border-strong placeholder:text-hozo-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-[invalid=true]:border-hozo-danger disabled:bg-hozo-surface-raised disabled:text-hozo-text-subtle disabled:cursor-not-allowed resize-none min-h-24',
          className,
        )}
      />
    )
  }
  return (
    <TextInput
      {...rest}
      ref={ref}
      onFocus={onFocus}
      onBlur={onBlur}
      multiline={false}
      disabled={disabled}
      editable={editable}
      readOnly={readOnly}
      aria-invalid={invalid}
      className={cx(
        'w-full rounded-hozo-control border bg-hozo-surface px-3 py-2 text-sm text-hozo-text border-hozo-border-strong placeholder:text-hozo-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-[invalid=true]:border-hozo-danger disabled:bg-hozo-surface-raised disabled:text-hozo-text-subtle disabled:cursor-not-allowed resize-none',
        className,
      )}
    />
  )
}

export { HozoInput as Input, type HozoInputProps as InputProps }
