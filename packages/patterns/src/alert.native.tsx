/**
 * An alert on React Native, where only Android has live regions (#983).
 *
 * - **Android** announces a change inside a view marked
 *   `accessibilityLiveRegion`, which takes the Web's `polite`/`assertive`
 *   words directly.
 * - **iOS** has no live region. The message is handed to
 *   `announceForAccessibility` when it appears and whenever it changes --
 *   only when every child is a string or a number, since nothing else can be
 *   spoken. A title is said first.
 *
 * The role is passed as well: React Native maps `role="alert"` for a reader
 * that asks what the view is, though on neither platform does the role alone
 * make anything speak.
 *
 * The buttons are beside the live region, not in it, as on the Web.
 *
 * `className` is resolved here at runtime, and its text styles are moved onto
 * a text child's `Text`: a `View` draws no text, and React Native does not
 * inherit a View's colour.
 */

import { hozoTextChildren, useHozoMessage } from '@hozo/behaviors'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { HozoInheritedScope, hozoCallerText } from '@hozo/primitives/generated/inherited-leaves'
import { Children, type ReactNode, useEffect } from 'react'
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { sentences } from './sentences.ts'
import { splitTextStyle } from './text-style.native.ts'

export type HozoAlertLive = 'polite' | 'assertive' | false

export interface HozoAlertAction {
  /** The button's words: "Try again", "View". */
  label: string
  onPress: () => void
}

export interface HozoAlertProps {
  children?: ReactNode
  /** What happened, in a few words, above the message. Not a heading. */
  title?: string
  /** One thing to do about it. Pressing it does not dismiss the alert. */
  action?: HozoAlertAction
  /**
   * Draws a button that calls this. The alert does not hide itself: stop
   * rendering it here.
   */
  onDismiss?: () => void
  /** What the dismiss button draws. An "×" by default. */
  dismissIcon?: ReactNode
  live?: HozoAlertLive
  className?: string
  /** The row the content and the dismiss button are in. */
  rowClassName?: string
  /** What holds the words and the action, beside the dismiss button. */
  contentClassName?: string
  titleClassName?: string
  actionClassName?: string
  dismissClassName?: string
  /** After the class list, as every pattern's `*Style` prop is. */
  style?: StyleProp<ViewStyle>
  /** @internal Prepared root class contribution compiled by the owner contract. */
  hozoAlertStyle?: () => StyleProp<ViewStyle | TextStyle>
}

interface InteractionState {
  pressed?: boolean
  hovered?: boolean
  focused?: boolean
}

const buttonStyle = (classes: string | undefined, interaction: InteractionState) =>
  splitTextStyle(
    hozoClasses(classes, {
      ...interaction,
      disabled: false,
      enabled: true,
      readOnly: true,
      'aria-disabled': false,
      'aria-selected': false,
      'aria-checked': false,
    }),
  )

export function HozoAlert({
  children,
  title,
  action,
  onDismiss,
  dismissIcon = '×',
  live = false,
  className,
  rowClassName,
  contentClassName,
  titleClassName,
  actionClassName,
  dismissClassName,
  style,
  hozoAlertStyle,
}: HozoAlertProps) {
  if (hozoAlertStyle && className !== undefined)
    throw new Error('Prepared Alert styles must consume className')
  const resolved = hozoAlertStyle
    ? hozoAlertStyle()
    : className
      ? hozoClasses(className)
      : undefined
  const [box, text] = resolved ? splitTextStyle(resolved) : [{}, {}]
  // `{error}{stale ? ' Showing old results.' : ''}` is one sentence in two
  // children: one `Text`, or a View would put each on a line of its own.
  const parts = Children.toArray(children)
  const spoken =
    parts.length > 0 && parts.every((part) => typeof part === 'string' || typeof part === 'number')
      ? parts.join('')
      : undefined
  const news = sentences([title, spoken])

  useEffect(() => {
    if (live && news && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(news)
  }, [live, news])

  const region = {
    role: live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined,
    accessibilityLiveRegion: live || undefined,
  } as const
  // Anything but text is given the text styles to inherit, which a caller's
  // build relies on (decision 013). Text beside an element still needs a `Text`
  // of its own: React Native draws none in a View.
  const message =
    spoken === undefined ? (
      <HozoInheritedScope style={hozoCallerText(text, [])}>
        {hozoTextChildren(children, text)}
      </HozoInheritedScope>
    ) : (
      <Text style={text}>{spoken}</Text>
    )
  if (title === undefined && !action && !onDismiss)
    return (
      <View {...region} style={[box, hozoAuthoredStyle(style)]}>
        {message}
      </View>
    )
  return (
    <View style={[box, hozoAuthoredStyle(style)]}>
      <View style={splitTextStyle(hozoClasses(rowClassName))[0]}>
        <View style={splitTextStyle(hozoClasses(contentClassName))[0]}>
          <View {...region}>
            {title === undefined ? null : (
              <Text style={[text, splitTextStyle(hozoClasses(titleClassName))[1]]}>{title}</Text>
            )}
            {message}
          </View>
          {action ? (
            <Pressable
              accessibilityRole="button"
              style={(interaction) => buttonStyle(actionClassName, interaction)[0]}
              onPress={() => action.onPress()}
            >
              {(interaction) => (
                <Text style={[text, buttonStyle(actionClassName, interaction)[1]]}>
                  {action.label}
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
        {onDismiss ? (
          <DismissButton
            names={title ?? spoken}
            className={dismissClassName}
            text={text}
            onDismiss={onDismiss}
            icon={dismissIcon}
          />
        ) : null}
      </View>
    </View>
  )
}

function DismissButton({
  names,
  className,
  text,
  onDismiss,
  icon,
}: {
  /** What is dismissed, when it is words. */
  names?: string
  className?: string
  text: TextStyle
  onDismiss: () => void
  icon: ReactNode
}) {
  const message = useHozoMessage()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        names === undefined
          ? message('hozo.alert.dismiss')
          : message('hozo.alert.dismissNamed', { title: names })
      }
      style={(interaction) => buttonStyle(className, interaction)[0]}
      onPress={() => onDismiss()}
    >
      {(interaction) =>
        typeof icon === 'string' || typeof icon === 'number' ? (
          <Text
            style={[text, buttonStyle(className, interaction)[1]]}
            importantForAccessibility="no"
            accessibilityElementsHidden
          >
            {icon}
          </Text>
        ) : (
          icon
        )
      }
    </Pressable>
  )
}

export {
  HozoAlert as Alert,
  type HozoAlertAction as AlertAction,
  type HozoAlertLive as AlertLive,
  type HozoAlertProps as AlertProps,
}
