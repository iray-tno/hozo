import { hozoTextChildren, useHozoMessage } from '@hozo/behaviors'
import { hozoPreflight } from '@hozo/engine/project'
import React, { type ComponentProps, type ReactNode } from 'react'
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
  type Role,
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { HozoDetails, HozoSummary } from './disclosure.native.tsx'
import { type MeterRegion, meterGauge } from './meter-gauge.ts'

export { Breadcrumb, type BreadcrumbProps } from './breadcrumb.native.tsx'
export type { BreadcrumbAncestor, BreadcrumbTextPart } from './breadcrumb-types.ts'

export interface SemanticsNativeProps {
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
  accessibilityHint?: string
  accessible?: boolean
}

// The public concept keeps one name across platform entry points even
// though its style and role fields use the platform's own types here.
export type SemanticsUniversalProps = SemanticsNativeProps

/** The same, for the ones that render text rather than a box. */
export interface SemanticsTextNativeProps extends Omit<SemanticsNativeProps, 'style'> {
  style?: StyleProp<TextStyle>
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

export function ListItem({ role = 'listitem', children, ...props }: SemanticsNativeProps) {
  return React.createElement(View, { role, ...props }, hozoTextChildren(children))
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

export interface DetailsNativeProps extends SemanticsNativeProps {
  open?: boolean
  defaultOpen?: boolean
  onToggle?: (open: boolean) => void
}

/**
 * The disclosure the Native backend emits, under the names this package
 * publishes.
 *
 * One implementation rather than two. The package-owned pair below is
 * what a compiled `<Details>` becomes; the old copy beside it had the same
 * bug the compiled path had, which
 * is how a second implementation goes wrong: it rendered every child
 * whether it was open or not, so the body never actually hid.
 */
/**
 * The one place a Native style has to be handed over as if it were a Web
 * one, and it is a resolver's limit rather than a claim about the value.
 *
 * A package resolves the component's Web types while checking both platform
 * entries
 * whichever platform it is building for, because `exports` carries a
 * single `types` and this package compiles both halves in one `tsc` run.
 * so the cast below is the boundary between CSS and Native style shapes.
 *
 * The alternative was a second disclosure in this file, which is what
 * used to be here: it rendered every child whether it was open or not, so
 * the body never hid. A cast at a known boundary beats a copy that drifts.
 */
const asWeb = (style: DetailsNativeProps['style']) =>
  style as unknown as ComponentProps<typeof HozoDetails>['style']

export function Details({
  open,
  defaultOpen,
  onToggle,
  children,
  style,
  ...props
}: DetailsNativeProps) {
  return (
    <HozoDetails
      open={open}
      defaultOpen={defaultOpen}
      onToggle={onToggle}
      style={asWeb(style)}
      {...props}
    >
      {children}
    </HozoDetails>
  )
}

export function Summary({ children, style, ...props }: SemanticsNativeProps) {
  return (
    <HozoSummary style={asWeb(style)} {...props}>
      {children}
    </HozoSummary>
  )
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

export interface MeterProps extends SemanticsNativeProps {
  value: number
  min?: number
  max?: number
  /** Where the range counts as low, high and best; they colour the bar. */
  low?: number
  high?: number
  optimum?: number
  accessibilityValue?: {
    min?: number
    max?: number
    now?: number
    text?: string
  }
}

/**
 * An amount within a known range, on React Native: the bar the browser draws
 * for `<meter>`, and the amount a reader hears.
 *
 * React Native accepts `role="meter"`, and Android does not map it to a
 * platform role yet, so the amount is carried by `accessibilityValue`,
 * which a reader announces either way. The range is 0 to 1 when left out,
 * as `<meter>` reads it.
 *
 * The bar is a track and a fill, coloured by `low`, `high` and `optimum` the
 * way Chrome colours its own (#788): the three colours are read off its
 * pixels, not chosen. The author's `style` -- compiled from `className` --
 * is the track's, so `bg-*`, `rounded-*` and the size all land where they
 * would on the Web; the fill is clipped to it. Children are a `<meter>`'s
 * fallback content, which no browser draws, so neither does this.
 */
export function Meter({
  value,
  min,
  max,
  low,
  high,
  optimum,
  role = 'meter',
  accessibilityValue,
  style,
  children: _children,
  ...props
}: MeterProps) {
  const { fraction, region } = meterGauge({ value, min, max, low, high, optimum })
  return React.createElement(
    View,
    {
      role,
      // A View is one element for a screen reader on Android only when it
      // says so; without this TalkBack's focus never landed on it (#789).
      accessible: true,
      // A percentage text and no range: Android rounds a range to whole
      // numbers, and TalkBack calls anything with one a "progress bar" (#789).
      accessibilityValue: accessibilityValue ?? { text: `${Math.round(fraction * 100)}%` },
      // `<meter>`'s box in Chrome, 80 x 16, for the reason `Progress` has
      // one: a View with none is zero pixels and absent from the tree.
      style: [METER_TRACK, style],
      ...props,
    },
    React.createElement(View, {
      style: [METER_FILL, { width: `${fraction * 100}%`, backgroundColor: METER_COLOURS[region] }],
    }),
  )
}

const METER_TRACK: ViewStyle = {
  width: 80,
  height: 16,
  backgroundColor: '#efefef',
  overflow: 'hidden',
  flexDirection: 'row',
}
const METER_FILL: ViewStyle = { height: '100%' }
/** Chrome's, sampled from a rendered `<meter>` in each region. */
const METER_COLOURS: Record<MeterRegion, string> = {
  optimum: '#107c10',
  suboptimal: '#ffb900',
  'even-less-good': '#d83b01',
}

/**
 * The names `@hozo/core` re-exports on the Web.
 *
 * The interfaces here are spelled `…NativeProps` because they are not the
 * DOM ones, but a caller importing `DetailsProps` from `@hozo/core` should
 * get a type on both platforms rather than one.
 */
export type DetailsProps = DetailsNativeProps
export type TimeProps = TimeNativeProps

export {
  HozoTable,
  HozoTableCaption,
  HozoTableCell,
  HozoTableRow,
  HozoTableSection,
  Table,
  TableBody,
  TableCaption,
  type TableCaptionProps,
  TableCell,
  type TableCellProps,
  TableFooter,
  TableHead,
  TableHeader,
  type TableProps,
  TableRow,
  type TableRowProps,
  type TableSectionProps,
} from './table.native.tsx'
