import { useHozoMessage } from '@hozo/behaviors'
import { Link } from '@hozo/primitives'
import { type StyleProp, Text, View, type ViewStyle } from 'react-native'
import type { BreadcrumbOptions } from './breadcrumb-types.ts'

export type BreadcrumbProps = BreadcrumbOptions<StyleProp<ViewStyle>>

const trail: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4, columnGap: 8 }
const item: ViewStyle = { flexDirection: 'row', minWidth: 0, maxWidth: '100%', gap: 8 }
const shrink = { flexShrink: 1, minWidth: 0 } as const

export function Breadcrumb({
  ancestors = [],
  current,
  accessibilityLabel,
  separator = '/',
  renderText = (text) => text,
  style,
  testID,
}: BreadcrumbProps) {
  const message = useHozoMessage()
  const divider = separator ? (
    <Text aria-hidden={true}>{renderText(separator, 'separator')}</Text>
  ) : null
  return (
    <View
      role="navigation"
      accessibilityLabel={message('hozo.breadcrumb.label', {}, accessibilityLabel)}
      // Do not group the trail into one focus target: the links must stay actionable.
      accessible={false}
      testID={testID}
      style={[trail, style]}
    >
      {ancestors.map(({ href, label, external }, index) => (
        <View key={href} style={item}>
          {index > 0 && divider}
          <Link href={href} external={external} style={shrink}>
            <Text style={{ textDecorationLine: 'underline' }}>{renderText(label, 'ancestor')}</Text>
          </Link>
        </View>
      ))}
      <View style={item}>
        {ancestors.length > 0 && divider}
        {/* Native has no aria-current; expose the same meaning without a fake link. */}
        <Text
          accessible={true}
          accessibilityLabel={message('hozo.breadcrumb.current', { label: current })}
          style={[shrink, { fontWeight: 'bold' }]}
        >
          {renderText(current, 'current')}
        </Text>
      </View>
    </View>
  )
}
