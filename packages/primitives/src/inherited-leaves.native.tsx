// Decision 013's two runtime pieces. Nearly every Native file emits the
// reader, and an app of any size has a scope somewhere, so they ship together.
import {
  HOZO_INHERITED_TEXT_FIELDS,
  HozoInheritedMetricsContext,
  HozoInheritedPaintContext,
  type HozoInheritedTextOwn,
  useHozoInheritedTextFrame,
} from '@hozo/engine/generated/text-inheritance-protocol'
import { type ComponentPropsWithRef, type ReactNode, useContext } from 'react'
import { type StyleProp, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native'
import { HozoInheritedTextScope } from './inherited-text-scope.tsx'

/**
 * @internal Generated ABI (decision 013). An outermost Text whose children
 * the compiler can see: strings and nested Text, which React Native itself
 * inherits from this host. Nothing below reads a frame, so none is published.
 *
 * It never merges or validates its own style: the inherited values go first and the element's own style last, so whatever the
 * element sets -- an Animated value, a platform colour, a font family the
 * protocol does not carry -- wins as written. This is the default route, and
 * a value the protocol cannot read must not throw in an application.
 */
export function HozoInheritedLeafText({
  style,
  children,
  hozoOpaque,
  ...props
}: ComponentPropsWithRef<typeof Text> & { hozoOpaque?: boolean }) {
  const metrics = useContext(HozoInheritedMetricsContext)
  const paint = useContext(HozoInheritedPaintContext)
  // Nothing published above: the host gets exactly the style a plain Text
  // would, so a tree with no text-styled container renders as it did.
  const bare = isEmpty(metrics) && isEmpty(paint)
  return (
    <Text
      {...props}
      style={bare ? style : [metrics as TextProps['style'], paint as TextProps['style'], style]}
    >
      {hozoOpaque ? (
        // A Text rendered by a child the compiler could not see inherits from
        // this host natively. It must not also apply the frame from outside,
        // which would put the outer value back over this host's own.
        <HozoInheritedMetricsContext.Provider value={EMPTY}>
          <HozoInheritedPaintContext.Provider value={EMPTY}>
            {children}
          </HozoInheritedPaintContext.Provider>
        </HozoInheritedMetricsContext.Provider>
      ) : (
        children
      )}
    </Text>
  )
}
// A pressable hands its text styles to a direct label (#876). The reader is
// the compiled form of the `Text` that label is, so it must stay one.
;(HozoInheritedLeafText as { hozoLabelText?: boolean }).hozoLabelText = true

const EMPTY = Object.freeze({})

function isEmpty(record: object): boolean {
  for (const _ in record) return false
  return true
}

/**
 * @internal Generated ABI (decision 013). Publishes a text-styled container's
 * declarations, merged over the inherited frame, to children the compiler
 * cannot see. Renders no host: the container keeps its own View.
 *
 * Its style is the compiler's, built only from the seven fields' plain values,
 * so it is read as is rather than validated like an author's.
 */
export function HozoInheritedScope({
  style,
  children,
}: {
  style?: StyleProp<TextStyle>
  children?: ReactNode
}) {
  const own = (StyleSheet.flatten(style) ?? EMPTY) as HozoInheritedTextOwn
  const frame = useHozoInheritedTextFrame(own)
  return <HozoInheritedTextScope frame={frame}>{children}</HozoInheritedTextScope>
}

/**
 * @internal Generated ABI (#2569). The text fields of a caller's class on an
 * enclosing View, for a Text the compiler can see. The container's own text
 * classes are copied onto that Text at build time, so the caller's, known
 * only at run time, are added after them, as they beat them on the Web
 * (decision 009). `masked` names the fields something nearer sets itself --
 * a container closer to the Text, or the Text -- which the caller's do not
 * reach on the Web either.
 *
 * A pressable's label is given its caller's this way too (#3120), in one list
 * with the pressable's own classes for a state, so that those stay over them.
 */
export function hozoCallerText(
  style: StyleProp<TextStyle>,
  masked: readonly string[],
): TextStyle | undefined {
  const flat = StyleSheet.flatten(style) as Record<string, unknown> | undefined
  if (!flat) return undefined
  let picked: Record<string, unknown> | undefined
  for (const field of HOZO_INHERITED_TEXT_FIELDS) {
    if (flat[field] !== undefined && !masked.includes(field)) {
      picked ??= {}
      picked[field] = flat[field]
    }
  }
  return picked as TextStyle | undefined
}
