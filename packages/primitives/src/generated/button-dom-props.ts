// What a Button's spread means on the Web, once the compiler has decided
// the element (#1096).
//
// `function B({ href, ...rest }) { return <Button {...rest} /> }` lowers to
// a `<button>` at build time (#656), but `rest` still holds the props in the
// primitive's vocabulary -- `onPress`, `accessibilityLabel` -- and spread raw
// onto the DOM they are unknown attributes. The click handler was the one
// that showed: an `@hozo/ui` Button that did nothing when clicked.
//
// So the spread goes through the same translation the uncompiled `Button`
// applies to its named props, and drops what that `Button` drops. Keys the
// spread does not hold are not set, because explicit attributes the
// compiler wrote before the spread must survive it.

import { type HozoDomStyle, hozoDomStyle } from '@hozo/engine'
import { BUTTON_TRIGGER_PROPS_WEB } from '../button-host-attributes.ts'

type Props = Record<string, unknown>

interface AccessibilityState {
  disabled?: boolean
  selected?: boolean
  checked?: boolean | 'mixed'
  busy?: boolean
  expanded?: boolean
}

/** `accessibilityState.disabled` disables a Button as the `disabled` prop does. */
const stateDisabled = (props: Props) =>
  (props.accessibilityState as AccessibilityState | undefined)?.disabled === true

const prevent = (event: { preventDefault(): void }) => event.preventDefault()

/**
 * What a wrapper writes to make the Button a trigger: read from the list the
 * uncompiled Button forwards, so the two cannot come apart (#2949). Each
 * caller has its own rule for `tabIndex`.
 */
const TRIGGER_PROPS = new Set<string>(
  BUTTON_TRIGGER_PROPS_WEB.filter((name) => name !== 'tabIndex'),
)

function common(out: Props, name: string, value: unknown): boolean {
  switch (name) {
    case 'accessibilityLabel':
      out['aria-label'] = value
      return true
    case 'accessibilityLanguage':
      out.lang = value
      return true
    case 'accessibilityHint':
      out['aria-description'] = value
      return true
    case 'testID':
      out['data-testid'] = value
      return true
    case 'nativeID':
      out.id = value
      return true
    case 'className':
    case 'children':
    // A disclosure trigger names what it opens (#1704).
    case 'aria-controls':
      out[name] = value
      return true
    case 'accessibilityState': {
      // `disabled` is the element's own business, read by each caller.
      const state = value as AccessibilityState | undefined
      out['aria-selected'] = state?.selected
      out['aria-checked'] = state?.checked
      out['aria-busy'] = state?.busy
      out['aria-expanded'] = state?.expanded
      return true
    }
    case 'style':
      out.style = hozoDomStyle(value as HozoDomStyle)
      return true
  }
  if (TRIGGER_PROPS.has(name) || name.startsWith('data-')) {
    out[name] = value
    return true
  }
  return false
}

/** A Button's spread onto the `<button>` the compiler chose. */
export function hozoButtonDomProps<T>(props: T): T {
  if (!props || typeof props !== 'object') return props
  const source = props as Props
  const out: Props = {}
  for (const name in source) {
    if (!Object.hasOwn(source, name)) continue
    const value = source[name]
    if (common(out, name, value)) continue
    if (name === 'tabIndex') {
      // A roving tab stop, as `Toolbar` hands its items (BUTTON_TRIGGER_PROPS_WEB).
      out.tabIndex = value
    } else if (name === 'onPress') {
      out.onClick = value
      if (value) out['data-hozo-pressable'] = ''
    } else if (name === 'disabled') {
      out.disabled = value
      out['data-hozo-disabled'] = value ? '' : undefined
    }
    // Anything else -- link-only props with no href, unknown keys -- the
    // uncompiled Button does not forward either.
  }
  if (stateDisabled(source)) {
    out.disabled = true
    out['data-hozo-disabled'] = ''
  }
  return out as T
}

/**
 * A Button's spread onto the `<a>` the compiler chose because it was given
 * an `href`. An anchor has no disabled state, so a press is suppressed
 * while disabled, as the compiler does for a named `onPress`. `disabled` is
 * the one the compiler saw named on the element, if any; one inside the
 * spread counts too.
 */
export function hozoLinkDomProps<T>(props: T, disabled?: unknown): T {
  if (!props || typeof props !== 'object') return props
  const source = props as Props
  const fromState = stateDisabled(source)
  const off = Boolean(disabled ?? source.disabled) || fromState
  const out: Props = {}
  const disable = (value: unknown) => {
    out['aria-disabled'] = value ? true : undefined
    out['data-hozo-disabled'] = value ? '' : undefined
    if (value) out.tabIndex = -1
    else if (!Object.hasOwn(source, 'tabIndex')) out.tabIndex = undefined
    if (value) {
      out.onClick ??= prevent
      out.onAuxClick = prevent
    }
  }
  for (const name in source) {
    if (!Object.hasOwn(source, name)) continue
    const value = source[name]
    if (common(out, name, value)) continue
    switch (name) {
      case 'onPress':
        out.onClick = off ? prevent : value
        break
      case 'tabIndex':
        // A roving tab stop, but never one while disabled.
        out.tabIndex = off ? -1 : value
        break
      case 'disabled':
        disable(value || fromState)
        break
      case 'target':
      case 'rel':
      case 'download':
        out[name] = value
        break
    }
  }
  if (fromState && !Object.hasOwn(source, 'disabled')) disable(true)
  return out as T
}
