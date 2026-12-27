import { useHozoMessage } from '@hozo/behaviors'
import {
  type HozoPressableInteractionState,
  usePressableInteraction,
} from '@hozo/behaviors/pressable-interaction'
import { hozoSplitTextStyle } from '@hozo/engine'
import { Link } from '@hozo/primitives'
import type { ComponentType, ReactNode } from 'react'
import {
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import type { BreadcrumbOptions } from './breadcrumb-types.ts'
import { type BreadcrumbLinkSlotFacts, breadcrumbLinkSlotConstants } from './slot-facts.native.ts'

/**
 * What a compiled `linkClassName` is called with: the link's own state, and
 * the facts that never change for a parent link.
 */
export type BreadcrumbLinkState = HozoPressableInteractionState & BreadcrumbLinkSlotFacts

export interface BreadcrumbProps extends BreadcrumbOptions<StyleProp<ViewStyle | TextStyle>> {
  /**
   * `linkClassName` as the compiler hands it over: React Native has no
   * `:focus-visible`, so the class list becomes a function of the link's
   * state, which only this component can see (#2644).
   */
  hozoLinkStyle?: (state: BreadcrumbLinkState) => StyleProp<ViewStyle | TextStyle>
}

const trail: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4, columnGap: 8 }
const item: ViewStyle = { flexDirection: 'row', minWidth: 0, maxWidth: '100%', gap: 8 }
const shrink = { flexShrink: 1, minWidth: 0 } as const
const underline: TextStyle = { textDecorationLine: 'underline' }

/**
 * `Link` as it is on this platform: a Pressable with a destination. The
 * package's type check resolves `@hozo/primitives` to its Web declarations,
 * which take neither a React Native style nor Pressable's events.
 */
const NativeLink = Link as unknown as ComponentType<
  PressableProps & { href: string; external?: boolean }
>

function split(style: StyleProp<ViewStyle | TextStyle>) {
  return hozoSplitTextStyle((StyleSheet.flatten(style) ?? {}) as Record<string, unknown>) as [
    ViewStyle,
    TextStyle,
  ]
}

export function Breadcrumb({
  ancestors = [],
  current,
  accessibilityLabel,
  accessibilityLanguage,
  separator = '/',
  renderText = (text) => text,
  linkStyle,
  hozoLinkStyle,
  style,
  testID,
}: BreadcrumbProps) {
  const message = useHozoMessage()
  // The trail's text classes (`text-sm`, a colour) reach its labels here,
  // because a View hands nothing down to the Text inside it.
  const [box, rowText] = split(style)
  const divider = separator ? (
    <Text aria-hidden={true} style={rowText}>
      {renderText(separator, 'separator')}
    </Text>
  ) : null
  return (
    <View
      role="navigation"
      accessibilityLabel={message('hozo.breadcrumb.label', {}, accessibilityLabel)}
      accessibilityLanguage={accessibilityLanguage}
      // Do not group the trail into one focus target: the links must stay actionable.
      accessible={false}
      testID={testID}
      style={[trail, box]}
    >
      {ancestors.map(({ href, label, external }, index) => (
        <View key={href} style={item}>
          {index > 0 && divider}
          <AncestorLink
            href={href}
            external={external}
            rowText={rowText}
            look={hozoLinkStyle}
            linkStyle={linkStyle}
          >
            {renderText(label, 'ancestor')}
          </AncestorLink>
        </View>
      ))}
      <View style={item}>
        {ancestors.length > 0 && divider}
        {/* Native has no aria-current; expose the same meaning without a fake link. */}
        <Text
          accessible={true}
          accessibilityLabel={message('hozo.breadcrumb.current', { label: current })}
          style={[shrink, rowText, { fontWeight: 'bold' }]}
        >
          {renderText(current, 'current')}
        </Text>
      </View>
    </View>
  )
}

/**
 * One parent link, which keeps its own hover, press and focus, so a ring
 * drawn on keyboard focus is this link's and not the trail's.
 */
function AncestorLink({
  href,
  external,
  rowText,
  look,
  linkStyle,
  children,
}: {
  href: string
  external?: boolean
  rowText: TextStyle
  look: BreadcrumbProps['hozoLinkStyle']
  linkStyle: BreadcrumbProps['linkStyle']
  children: ReactNode
}) {
  const { state, handlers } = usePressableInteraction({ focusVisible: true })
  const [linkBox, linkText] = split([
    look?.({ ...breadcrumbLinkSlotConstants, ...state }),
    linkStyle,
  ])
  return (
    <NativeLink
      href={href}
      external={external}
      style={[shrink, linkBox]}
      onHoverIn={handlers.hoverIn}
      onHoverOut={handlers.hoverOut}
      onFocus={handlers.focus}
      onBlur={handlers.blur}
      onPointerDown={handlers.pointerDown}
      onKeyDown={handlers.keyDown}
      onPressIn={handlers.pressIn}
      onPressOut={handlers.pressOut}
    >
      <Text style={[underline, rowText, linkText]}>{children}</Text>
    </NativeLink>
  )
}

export { Breadcrumb as HozoBreadcrumb, type BreadcrumbProps as HozoBreadcrumbProps }
