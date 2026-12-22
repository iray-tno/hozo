/**
 * A checkbox group with a look, wearing `@hozo/patterns`.
 *
 * The boxes look as `Checkbox` does, row and mark both. With a select-all, the options are
 * set in under it, which is how a reader of the page sees what it covers.
 *
 * The space is on each part and not a `gap`: a `<legend>` is laid out outside
 * its fieldset's flex box, so a gap would miss it on the Web and count it on
 * React Native.
 */

import {
  CheckboxGroup as CheckboxGroupPattern,
  type CheckboxGroupProps,
  type CheckboxOption as HozoCheckboxOption,
} from '@hozo/patterns'
import { checkboxIndicator } from './toggle.tsx'

export type { HozoCheckboxOption }
export type HozoCheckboxGroupProps<T> = Pick<
  CheckboxGroupProps<T>,
  | 'label'
  | 'options'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'selectAllLabel'
  | 'description'
  | 'error'
  | 'className'
>

const shell = 'flex w-full min-w-0 flex-col'
const labelText = 'pb-1 text-sm font-medium text-hozo-text'
const describeText = 'pb-1 text-sm text-hozo-text-muted'
const errorText = 'pb-1 text-sm font-medium text-hozo-danger-text'
// `Checkbox`'s own list, written out again so that each stays one literal the
// compiler can read; `checkbox-group.test.ts` holds the two together.
const row =
  'relative block w-full text-left text-sm leading-6 text-hozo-text rounded-hozo-control ps-9 pe-3 py-2 cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:text-hozo-text-subtle disabled:hover:bg-transparent disabled:cursor-not-allowed'
const LIST = 'flex flex-col'
const UNDER_ALL = 'flex flex-col ps-6'

export function HozoCheckboxGroup<T>({ className, ...rest }: HozoCheckboxGroupProps<T>) {
  return (
    <CheckboxGroupPattern
      {...rest}
      className={className ? `${shell} ${className}` : shell}
      labelClassName={labelText}
      descriptionClassName={describeText}
      errorClassName={errorText}
      optionClassName={row}
      listClassName={rest.selectAllLabel === undefined ? LIST : UNDER_ALL}
      indicator={checkboxIndicator}
    />
  )
}

export {
  HozoCheckboxGroup as CheckboxGroup,
  type HozoCheckboxGroupProps as CheckboxGroupProps,
  type HozoCheckboxOption as CheckboxOption,
}
