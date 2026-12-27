// The components with no dependency beyond React Native, in a module of
// their own so that importing one does not load the rest of the package.
// `@hozo/metro` rewrites `import { Main } from '@hozo/core'` to the module
// that defines `Main`; while that was the entry, every app that drew a
// landmark also loaded Breadcrumb, Table, Meter and the disclosure (#2462).
import { hozoTextChildren, useHozoMessage } from '@hozo/behaviors'
import { hozoPreflight } from '@hozo/engine/project'
import type { HozoDataProps } from '@hozo/primitives'
import React, { type ComponentRef, type ReactNode, type Ref } from 'react'
// The components rather than their names. These files used to render
// `React.createElement('View')`, and React Native resolves a string tag
// through its view config registry, where the registered names are
// `RCTView` and `RCTText` -- never `View` or `Text`. Every one of these
// would have thrown "View config getter callback for component `View`
// must be a function" on the first render. Nothing caught it because
// nothing imported these files: the tests next to them render the Web
// half through `react-dom/server`.
import {
  type AccessibilityRole,
  type GestureResponderEvent,
  type Role,
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'

export interface SemanticsNativeProps extends HozoDataProps {
  /**
   * Tailwind classes, read by the compiler and gone by runtime.
   *
   * The Web half of this file has always declared it; this half never
   * did, and nothing noticed because the `react-native` export condition
   * carried no `types`, so a React Native app was type-checked against
   * the Web declarations instead. Uncompiled, the prop is simply ignored
   * here -- which is what the fallback components are for.
   */
  className?: string
  children?: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
  nativeID?: string
  /**
   * React Native's own unions rather than `string`.
   *
   * `any` and a bare `string` are the same mistake at different sizes: a
   * prop that agrees with anything checks nothing. The Web half of this
   * file has always said `CSSProperties`; this half said `any`, so a Web-only
   * style or a role React Native has never heard of passed in silence.
   *
   * `Role` is the wider of the two and carries the landmark roles these
   * components exist for. `AccessibilityRole` is the older prop and does
   * not -- which is a difference this file had a bug in.
   */
  role?: Role
  accessibilityRole?: AccessibilityRole
  accessibilityLabel?: string
  accessibilityLanguage?: string
  accessibilityHint?: string
  accessible?: boolean
  /** The host view, as `View` hands it over (#2500). */
  ref?: Ref<ComponentRef<typeof View>>
}

// The public concept keeps one name across platform entry points even
// though its style and role fields use the platform's own types here.
export type SemanticsUniversalProps = SemanticsNativeProps

/** The same, for the ones that render text rather than a box. */
export interface SemanticsTextNativeProps extends Omit<SemanticsNativeProps, 'style' | 'ref'> {
  style?: StyleProp<TextStyle>
  ref?: Ref<ComponentRef<typeof Text>>
}

export interface TimeNativeProps extends SemanticsTextNativeProps {
  dateTime?: string
  datetime?: string
}

export function Main({ role = 'main', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export function Header({ role = 'banner', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export function Footer({ role = 'contentinfo', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export function Aside({ role = 'complementary', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

/**
 * The one landmark React Native has no word for.
 *
 * Its `Role` union carries every other role in this file -- banner,
 * complementary, contentinfo, navigation, main, figure, group, list,
 * separator -- and for search it has `searchbox`, which is the field
 * rather than the region around it. `accessibilityRole: 'search'` means
 * the field too.
 *
 * So this is a plain box here, and says so, rather than claiming a
 * landmark by naming a widget. The Web half is a real `<search>`.
 */
export function Search({ children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, props, hozoTextChildren(children))
}

export function Section({ children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, props, hozoTextChildren(children))
}

export function Article({ role = 'article', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export function Nav({ role = 'navigation', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export interface ListProps extends SemanticsNativeProps {
  ordered?: boolean
}

export function List({ ordered: _ordered, role = 'list', children, ...props }: ListProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export interface ListItemProps extends SemanticsNativeProps {
  /**
   * A press anywhere in the row that no control inside it took, as the
   * Web half: the row takes the responder, and a `Pressable` inside is
   * asked first (#2500).
   */
  onPress?: (event: GestureResponderEvent) => void
}

export function ListItem({ role = 'listitem', children, onPress, ...props }: ListItemProps) {
  const press = onPress
    ? { onStartShouldSetResponder: () => true, onResponderRelease: onPress }
    : undefined
  return React.createElement(View, { role, ...press, ...props }, hozoTextChildren(children))
}

export function Figure({ role = 'figure', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export function Figcaption(props: SemanticsTextNativeProps) {
  return React.createElement(Text, props)
}

export function Time(props: TimeNativeProps) {
  return React.createElement(Text, props)
}

export function Address({ children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, props, hozoTextChildren(children))
}

export function Fieldset({ role = 'group', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

export function Legend({ style, ...props }: SemanticsTextNativeProps) {
  return React.createElement(Text, { style: [{ fontWeight: 'bold' }, style], ...props })
}

export function Term({ style, ...props }: SemanticsTextNativeProps) {
  return React.createElement(Text, { style: [{ fontWeight: 'bold' }, style], ...props })
}

export function Description({ children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, props, hozoTextChildren(children))
}

export function TermList({ role = 'list', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
}

TermList.Term = Term
TermList.Description = Description

export interface SeparatorProps extends SemanticsNativeProps {
  orientation?: 'horizontal' | 'vertical'
  decorative?: boolean
}

export function Separator({
  orientation = 'horizontal',
  decorative = false,
  role = decorative ? 'none' : 'separator',
  style,
  children,
  ...props
}: SeparatorProps) {
  const thickness = hozoPreflight ? 1 : 2
  const defaultStyle =
    orientation === 'vertical'
      ? { width: thickness, alignSelf: 'stretch' as const }
      : { height: thickness, alignSelf: 'stretch' as const }
  // Only `role` carries "separator": React Native's `accessibilityRole`
  // has no such value, so the line that used to set it here was a string
  // the platform would ignore. `none` it does have, and that is the half
  // worth keeping -- a decorative rule should be silent on both props.
  return React.createElement(
    View,
    {
      role,
      accessibilityRole: decorative ? 'none' : undefined,
      style: [defaultStyle, style],
      ...props,
    },
    hozoTextChildren(children),
  )
}

export interface ProgressProps extends SemanticsNativeProps {
  value?: number
  max?: number
  accessibilityValue?: {
    min?: number
    max?: number
    now?: number
    text?: string
  }
}

export function Progress({
  value,
  max,
  role = 'progressbar',
  accessibilityValue,
  style,
  children,
  ...props
}: ProgressProps) {
  return React.createElement(
    View,
    {
      role,
      accessibilityRole: 'progressbar',
      // One element, or Android never focuses it; see `Meter`.
      accessible: true,
      // Scaled to 0..100 when `max` is given: Android takes whole numbers, so
      // 0.5 of 1 would otherwise be read as "0" (#789).
      accessibilityValue:
        accessibilityValue ??
        (max !== undefined && value !== undefined
          ? { min: 0, max: 100, now: Math.round((value / max) * 100) }
          : { min: 0, max: max ?? 100, now: value }),
      // The box the browser gives `<progress>` and React Native gives
      // nothing. Measured in headless Chrome under this project’s own
      // preflight: 160 x 16. Without it a `View` is zero pixels in both
      // directions -- invisible on screen, and absent from the
      // accessibility tree as well, since Android does not report a
      // zero-area view (#309).
      //
      // The author’s style comes second, so any of it wins.
      style: [{ width: 160, height: 16 }, style],
      ...props,
    },
    hozoTextChildren(children),
  )
}

export interface BadgeProps extends SemanticsNativeProps {
  count?: number
  max?: number
  children?: ReactNode
}

/**
 * A short status label, on React Native: a `Text`, which -- unlike a
 * `<span>` -- may carry an `accessibilityLabel`, so a count is the digit
 * drawn and the sentence read with nothing hidden.
 */
export function Badge({ count, max, accessibilityLabel, children, ...props }: BadgeProps) {
  const message = useHozoMessage()
  if (count === undefined) {
    return React.createElement(Text, { accessibilityLabel, ...props }, children)
  }
  const over = max !== undefined && count > max
  const shown = over ? `${max}+` : String(count)
  const label =
    accessibilityLabel ?? (over ? message('hozo.badge.overflow', { max: max as number }) : shown)
  return React.createElement(Text, { ...props, accessibilityLabel: label }, shown)
}

export interface SkeletonProps extends SemanticsNativeProps {
  children?: ReactNode
}

/**
 * A loading placeholder, on React Native: a `View` hidden from assistive
 * technology. Compiled, an animation class on it runs only when motion is
 * allowed; this fallback for an uncompiled file draws whatever `style` it is
 * given.
 */
export function Skeleton({ children, ...props }: SkeletonProps) {
  return React.createElement(View, { ...props, 'aria-hidden': true }, children)
}
