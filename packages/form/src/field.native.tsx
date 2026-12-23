/**
 * A field on React Native, where nothing points at anything (#983).
 *
 * The Web half wires four elements with ids. Here:
 *
 * - **The label** is a `Text` with a `nativeID`, and the control is handed
 *   `accessibilityLabelledBy` -- which React Native implements on Android
 *   only. iOS has no labelling reference at all, so the control is also
 *   handed the label as `accessibilityLabel`, a string. A label that is an
 *   element has no string to give, which is what the `accessibilityLabel`
 *   prop is for; without either the control is unnamed on iOS, and that is
 *   said once in development.
 * - **The error and the description** have no `aria-describedby` on either
 *   platform. They become the control's `accessibilityHint`, read after its
 *   name, in the Web's order: the error first.
 * - **Required** has no state to put it in -- React Native maps no
 *   `aria-required` -- so the hint ends with it. The asterisk stays hidden,
 *   as on the Web: it is a picture of what the hint now says.
 * - **Invalid** has no accessibility state either, so the hint's error is what a
 *   reader says. The control is still told, as on the Web: it is what
 *   `aria-[invalid=true]:` styles, such as `@hozo/ui`'s red border, look at.
 * - **The error is announced** when it appears, as `role="alert"` makes it on
 *   the Web, through `announceForAccessibility`.
 *
 * Only a string or a number can be read into a hint or an announcement. An
 * error or a description that is an element is still drawn, and not read.
 */

import { useHozoMessage } from '@hozo/behaviors'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useEffect, useId } from 'react'
import {
  AccessibilityInfo,
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { nonControlClassFacts } from './class-facts.native.ts'

/** What a control needs to be part of a field, on React Native. */
export interface HozoFieldControl {
  /** The label's text, which is all iOS can be given. */
  accessibilityLabel: string | undefined
  /** The label's `nativeID`, which Android reads instead. */
  accessibilityLabelledBy: string
  /** The error, the description and whether it is required, in that order. */
  accessibilityHint: string | undefined
  /** True when there is an error, for how the control looks. */
  'aria-invalid': true | undefined
  /**
   * The caller's `controlId`, where one was given, so the control can be
   * found by it. Absent otherwise: nothing on React Native points at a
   * control by id, so there is nothing to make one for.
   */
  nativeID?: string
}

export interface HozoFieldProps {
  label: ReactNode
  /**
   * The control's id, where the caller already has one (#2478). On the Web it
   * is what the label points at; here, where a label points at nothing, it is
   * the control's `nativeID`.
   */
  controlId?: string
  /** The control's name where `label` is not a string. */
  accessibilityLabel?: string
  children: (control: HozoFieldControl) => ReactNode
  description?: ReactNode
  error?: ReactNode
  required?: boolean
  className?: string
  labelClassName?: string
  requiredClassName?: string
  descriptionClassName?: string
  errorClassName?: string
  /** @internal Complete prepared root class contribution (RFC 010). */
  hozoFieldStyle?: () => StyleProp<ViewStyle>
  /** @internal Complete prepared label class contribution (RFC 010). */
  hozoLabelStyle?: () => StyleProp<TextStyle>
  /** @internal Complete prepared required mark class contribution (RFC 010). */
  hozoRequiredStyle?: () => StyleProp<TextStyle>
  /** @internal Complete prepared description class contribution (RFC 010). */
  hozoDescriptionStyle?: () => StyleProp<TextStyle>
  /** @internal Complete prepared error class contribution (RFC 010). */
  hozoErrorStyle?: () => StyleProp<TextStyle>
}

function spoken(node: ReactNode): string | undefined {
  return typeof node === 'string' || typeof node === 'number' ? String(node) : undefined
}

let warned = false

export function HozoField({
  label,
  controlId,
  accessibilityLabel,
  children,
  description,
  error,
  required,
  className,
  labelClassName,
  requiredClassName,
  descriptionClassName,
  errorClassName,
  hozoFieldStyle,
  hozoLabelStyle,
  hozoRequiredStyle,
  hozoDescriptionStyle,
  hozoErrorStyle,
}: HozoFieldProps) {
  if (hozoFieldStyle && className !== undefined)
    throw new Error('Prepared Field styles must consume className')
  if (hozoLabelStyle && labelClassName !== undefined)
    throw new Error('Prepared Field styles must consume labelClassName')
  if (hozoRequiredStyle && requiredClassName !== undefined)
    throw new Error('Prepared Field styles must consume requiredClassName')
  if (hozoDescriptionStyle && descriptionClassName !== undefined)
    throw new Error('Prepared Field styles must consume descriptionClassName')
  if (hozoErrorStyle && errorClassName !== undefined)
    throw new Error('Prepared Field styles must consume errorClassName')
  const message = useHozoMessage()
  const labelId = `${useId()}-label`
  const name = accessibilityLabel ?? spoken(label)
  if (name === undefined && !warned) {
    warned = true
    console.warn(
      '[hozo] Field has a label that is not a string and no `accessibilityLabel`, so its ' +
        'control has no name on iOS, which has no way to point at the label.',
    )
  }
  const errorText = spoken(error)
  // Sentences, so a reader pauses between them; a part that already ends a
  // sentence is not given a second full stop.
  const hint =
    [errorText, spoken(description), required ? message('hozo.field.required') : undefined]
      .filter((part): part is string => part !== undefined && part !== '')
      .reduce(
        (text, part) => (text ? `${text}${/[.!?。]$/.test(text) ? ' ' : '. '}${part}` : part),
        '',
      ) || undefined

  useEffect(() => {
    if (errorText) AccessibilityInfo.announceForAccessibility(errorText)
  }, [errorText])

  return (
    <View style={hozoFieldStyle ? hozoFieldStyle() : hozoClasses(className, nonControlClassFacts)}>
      <Text
        nativeID={labelId}
        style={
          hozoLabelStyle ? hozoLabelStyle() : hozoClasses(labelClassName, nonControlClassFacts)
        }
      >
        {label}
        {required ? (
          <Text
            aria-hidden
            style={
              hozoRequiredStyle
                ? hozoRequiredStyle()
                : hozoClasses(requiredClassName, nonControlClassFacts)
            }
          >
            {' *'}
          </Text>
        ) : null}
      </Text>
      {children({
        accessibilityLabel: name,
        accessibilityLabelledBy: labelId,
        accessibilityHint: hint,
        'aria-invalid': error === undefined ? undefined : true,
        ...(controlId === undefined ? {} : { nativeID: controlId }),
      })}
      {error === undefined ? null : (
        <Text
          style={
            hozoErrorStyle ? hozoErrorStyle() : hozoClasses(errorClassName, nonControlClassFacts)
          }
        >
          {error}
        </Text>
      )}
      {description === undefined ? null : (
        <Text
          style={
            hozoDescriptionStyle
              ? hozoDescriptionStyle()
              : hozoClasses(descriptionClassName, nonControlClassFacts)
          }
        >
          {description}
        </Text>
      )}
    </View>
  )
}

export {
  HozoField as Field,
  type HozoFieldControl as FieldControl,
  type HozoFieldProps as FieldProps,
}
