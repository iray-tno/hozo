// Canonical authored primitives. The compiler normally lowers these to a
// platform element, but these implementations keep uncompiled and partially
// compiled source useful instead of turning compilation into a runtime
// requirement.

import {
  type HozoDomStyle,
  hozoDomStyle,
  hozoRuntimeText,
  hozoViewBase,
  hozoViewClassName,
  type ResponderProps,
  useResponderDomProps,
} from '@hozo/engine'
import {
  type AriaAttributes,
  type AriaRole,
  type CSSProperties,
  type FocusEventHandler,
  type KeyboardEventHandler,
  type MouseEventHandler,
  type PointerEventHandler,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  BUTTON_TRIGGER_PROPS_WEB,
  type ButtonDataProps,
  buttonDataProps,
  buttonTriggerProps,
} from './button-host-attributes.ts'
import { type HozoDataProps, hozoDataProps } from './data-props.ts'
import { type FocusHandler, hozoFocusWithinDomProps } from './focus-within-dom.ts'
import { HozoLink } from './link.ts'
import { HozoPressable, type HozoPressableProps } from './pressable.ts'
import { HozoTextInput, type HozoTextInputProps } from './text-input.ts'
import { webRole } from './web-role.ts'

export type {
  HozoResponderEvent,
  HozoResponderTouch,
  HozoTouchHistory,
  HozoTouchTrack,
  ResponderProps,
} from '@hozo/engine'

export interface HozoLayoutRectangle {
  x: number
  y: number
  width: number
  height: number
}

export interface HozoLayoutEvent {
  nativeEvent: { layout: HozoLayoutRectangle }
}

export type HozoStyle = HozoDomStyle

export interface UniversalProps extends HozoDataProps {
  role?: AriaRole
  /** React Native's name for `role`, which wins when both are given. */
  accessibilityRole?: string
  style?: HozoStyle
  testID?: string
  nativeID?: string
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only'
  accessibilityState?: {
    disabled?: boolean
    selected?: boolean
    checked?: boolean | 'mixed'
    busy?: boolean
    expanded?: boolean
  }
  accessibilityValue?: { min?: number; max?: number; now?: number; text?: string }
  accessibilityLiveRegion?: 'none' | 'polite' | 'assertive'
  accessibilityLabel?: string
  accessibilityLanguage?: string
  accessibilityHint?: string
  onLayout?: (event: HozoLayoutEvent) => void
}

function universalDomProps(props: UniversalProps) {
  const state = props.accessibilityState
  const value = props.accessibilityValue
  return {
    role: props.role ?? webRole(props.accessibilityRole),
    style: hozoDomStyle(props.style),
    'data-testid': props.testID,
    id: props.nativeID,
    'data-hozo-pointer-events': props.pointerEvents,
    'data-hozo-disabled': state?.disabled ? '' : undefined,
    'aria-disabled': state?.disabled,
    'aria-selected': state?.selected,
    'aria-checked': state?.checked,
    'aria-busy': state?.busy,
    'aria-expanded': state?.expanded,
    'aria-valuemin': value?.min,
    'aria-valuemax': value?.max,
    'aria-valuenow': value?.now,
    'aria-valuetext': value?.text,
    'aria-live':
      props.accessibilityLiveRegion === 'none' ? undefined : props.accessibilityLiveRegion,
    'aria-label': props.accessibilityLabel,
    lang: props.accessibilityLanguage,
    'aria-description': props.accessibilityHint,
    // Last, so an author's own `data-testid` is not erased by an absent `testID`.
    ...hozoDataProps(props),
  } as const
}

/**
 * The element, for `onLayout` and the responder, and the caller's `ref` too.
 *
 * React Native's `View` takes a `ref`, and the compiled `<div>` passes one
 * straight through. This fallback held its own ref for `onLayout` and gave
 * the caller nothing, so whether `ref` worked depended on whether the
 * compiler had run. `setRef` hands the node to both.
 */
function useLayoutRef<T extends HTMLElement>(
  onLayout?: (event: HozoLayoutEvent) => void,
  forwarded?: Ref<T>,
) {
  const elementRef = useRef<T>(null)
  // A new function only when the caller's ref changes, so React detaches the
  // old one and attaches the new rather than re-running both every render.
  const setRef = useCallback(
    (node: T | null) => {
      elementRef.current = node
      if (typeof forwarded === 'function') forwarded(node)
      else if (forwarded) forwarded.current = node
    },
    [forwarded],
  )
  const callbackRef = useRef(onLayout)
  callbackRef.current = onLayout

  useEffect(() => {
    const element = elementRef.current
    if (!element || !callbackRef.current) return

    let previous = ''
    const emit = () => {
      const rect = element.getBoundingClientRect()
      const layout = {
        x: element.offsetLeft,
        y: element.offsetTop,
        width: rect.width,
        height: rect.height,
      }
      const key = `${layout.x}:${layout.y}:${layout.width}:${layout.height}`
      if (key === previous) return
      previous = key
      callbackRef.current?.({ nativeEvent: { layout } })
    }

    emit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(emit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { elementRef, setRef }
}

export interface ViewProps extends UniversalProps, ResponderProps {
  className?: string
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
  /**
   * A tab stop for a container that is not a control: a scrollable region a
   * keyboard user has to reach, for one (#2686). React Native's prop, which
   * the compiler already writes as `tabIndex`; `false` keeps the element
   * focusable by script only.
   */
  focusable?: boolean
  /** React Native's other spelling of `focusable`, which wins when both are given. */
  tabIndex?: 0 | -1
  /** These hear what happens inside the element as well, as on React Native. */
  onFocus?: FocusEventHandler<HTMLElement>
  onBlur?: FocusEventHandler<HTMLElement>
  onKeyDown?: KeyboardEventHandler<HTMLElement>
  /**
   * Called with `true` when focus moves into this element or anything inside
   * it, and with `false` when it leaves (#2686). Moving between two fields
   * inside says nothing: this is `focus-within:` as a value, on both
   * platforms.
   */
  onFocusWithinChange?: (focused: boolean) => void
  /**
   * Out of reach: no press, no focus and no screen reader enters the subtree,
   * and it stays on the page (#2783). For a closed drawer, a slide that is
   * off screen, or a copy drawn only to be measured. React Native has no
   * such prop, so the compiler writes the ones that stop touch and hide the
   * subtree from a screen reader; a hardware keyboard can still focus a
   * control inside.
   */
  inert?: boolean
}

export function View({
  className,
  children,
  onLayout,
  ref,
  focusable,
  tabIndex,
  onFocus,
  onBlur,
  onKeyDown,
  onFocusWithinChange,
  inert,
  ...universal
}: ViewProps) {
  const { elementRef, setRef } = useLayoutRef<HTMLDivElement>(onLayout, ref)
  const responder = useResponderDomProps(elementRef, universal)
  const heard = {
    ...hozoFocusWithinDomProps(
      onFocusWithinChange,
      onFocus as FocusHandler | undefined,
      onBlur as FocusHandler | undefined,
    ),
    onKeyDown,
  }
  return (
    <>
      {hozoViewBase()}
      <div
        ref={setRef}
        className={hozoViewClassName(className)}
        tabIndex={tabIndex ?? (focusable === undefined ? undefined : focusable ? 0 : -1)}
        inert={inert}
        {...heard}
        {...universalDomProps(universal)}
        {...responder}
      >
        {children}
      </div>
    </>
  )
}

/** The compiled stylesheet's rule for `data-hozo-lines`, for this count alone. */
function lineLimit(lines: number) {
  const oneLine = lines === 1 ? ';word-break:break-all' : ''
  return (
    <style href={`hozo-lines-${lines}`} precedence="hozo-base">
      {`@layer base{[data-hozo-lines="${lines}"]{display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:${lines}${oneLine}}}`}
    </style>
  )
}

export interface TextProps extends UniversalProps {
  className?: string
  children?: ReactNode
  /** Cuts the text after this many lines: up to 10 on the Web. 0 is no limit. */
  numberOfLines?: number
  /** Where cut text gets its ellipsis. The Web always cuts the end (`tail`). */
  ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip'
  /** `false` stops the text being selected on the Web, where it can be by default. */
  selectable?: boolean
  ref?: Ref<HTMLSpanElement>
}

export function Text({
  className,
  children,
  onLayout,
  ref,
  numberOfLines,
  ellipsizeMode: _ellipsizeMode,
  selectable,
  style,
  ...universal
}: TextProps) {
  const { setRef } = useLayoutRef<HTMLSpanElement>(onLayout, ref)
  const breaks = hozoRuntimeText(children)
  return (
    <>
      {breaks}
      {numberOfLines !== undefined && numberOfLines > 0 && lineLimit(numberOfLines)}
      <span
        data-hozo-text={breaks && ''}
        ref={setRef}
        className={className}
        data-hozo-lines={numberOfLines}
        {...universalDomProps({
          ...universal,
          style:
            selectable === false
              ? [{ userSelect: 'none', WebkitUserSelect: 'none' }, style]
              : style,
        })}
      >
        {children}
      </span>
    </>
  )
}

export interface ImageProps extends UniversalProps {
  className?: string
  src: HozoImageSource
  defaultSource?: HozoImageSource
  alt?: string
  accessibilityLabel?: string
  /**
   * The image's intrinsic size, so the browser reserves its box before the
   * file arrives (#1674). React Native's `Image` takes the same two props.
   */
  width?: number
  height?: number
  /** Web only; React Native ignores them. */
  loading?: 'eager' | 'lazy'
  decoding?: 'async' | 'auto' | 'sync'
  fetchPriority?: 'auto' | 'high' | 'low'
  onLoad?: (event: unknown) => void
  onError?: (event: unknown) => void
  ref?: Ref<HTMLImageElement>
}

export interface HozoImageSourceObject {
  uri?: string
  default?: string
}

export type HozoImageSource =
  | string
  | number
  | HozoImageSourceObject
  | readonly HozoImageSourceObject[]

function webImageSource(source?: HozoImageSource): string | undefined {
  if (typeof source === 'string') return source
  if (!source || typeof source !== 'object') return undefined
  if (Array.isArray(source)) {
    for (const candidate of source) {
      const resolved = webImageSource(candidate)
      if (resolved) return resolved
    }
    return undefined
  }
  const object = source as HozoImageSourceObject
  return typeof object.uri === 'string'
    ? object.uri
    : typeof object.default === 'string'
      ? object.default
      : undefined
}

export function Image({
  className,
  src,
  defaultSource,
  alt,
  accessibilityLabel,
  width,
  height,
  loading,
  decoding,
  fetchPriority,
  onLoad,
  onError,
  onLayout,
  ref,
  ...universal
}: ImageProps) {
  const { setRef } = useLayoutRef<HTMLImageElement>(onLayout, ref)
  const [failedSource, setFailedSource] = useState<HozoImageSource>()
  const primary = webImageSource(src)
  const fallback = webImageSource(defaultSource)
  const webSrc = (failedSource === src ? undefined : primary) ?? fallback
  // A server-rendered `<img>` starts loading before React hydrates, so its
  // `error` event may already have fired when `onError` is attached (#1156).
  // `complete && naturalWidth === 0` spots that, and `decode()` separates a
  // broken load from a widthless SVG that some browsers report as 0px wide.
  // The caller's `onError` is not synthesized here because the native error
  // event has already come and gone before hydration.
  const stateRef = useRef({ src, primary, fallback, failedSource })
  stateRef.current = { src, primary, fallback, failedSource }
  const imageRef = useCallback(
    (node: HTMLImageElement | null) => {
      setRef(node)
      const current = stateRef.current
      if (
        node &&
        current.primary &&
        current.fallback &&
        current.failedSource !== current.src &&
        node.complete &&
        node.naturalWidth === 0
      ) {
        const failed = current.src
        if (typeof node.decode === 'function') {
          node.decode().then(undefined, () => {
            if (stateRef.current.src === failed) setFailedSource(failed)
          })
        } else {
          setFailedSource(failed)
        }
      }
    },
    [setRef],
  )
  return (
    <img
      ref={imageRef}
      className={className}
      src={webSrc}
      alt={alt ?? accessibilityLabel ?? ''}
      // Forwarded as the compiled `<img>` forwards them, so a page renders
      // the same with or without the compiler (#1674).
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      onLoad={onLoad}
      onError={(event) => {
        setFailedSource(src)
        onError?.(event)
      }}
      {...universalDomProps(universal)}
    />
  )
}

export {
  HozoPressable as Pressable,
  type HozoPressableProps as PressableProps,
  HozoTextInput as TextInput,
  type HozoTextInputProps as TextInputProps,
}

export interface LinkProps {
  className?: string
  children?: ReactNode
  style?: CSSProperties
  testID?: string
  nativeID?: string
  accessibilityLabel?: string
  accessibilityLanguage?: string
  accessibilityHint?: string
  'aria-hidden'?: boolean
  href: string
  target?: '_blank' | '_self' | '_parent' | '_top' | string
  rel?: string
  download?: boolean | string
  external?: boolean
  replace?: boolean
  prefetch?: boolean
  onPress?: MouseEventHandler<HTMLAnchorElement>
  disabled?: boolean
}

export function Link({ children, ...props }: LinkProps) {
  return <HozoLink {...props}>{children}</HozoLink>
}

export interface ButtonProps extends ButtonDataProps {
  className?: string
  children?: ReactNode
  onPress?: MouseEventHandler<HTMLElement>
  disabled?: boolean
  accessibilityLabel?: string
  accessibilityLanguage?: string
  accessibilityHint?: string
  href?: string
  external?: boolean
  replace?: boolean
  prefetch?: boolean
  target?: '_blank' | '_self' | '_parent' | '_top' | string
  rel?: string
  download?: boolean | string
  testID?: string
  /** Stable host ID: DOM id on Web, nativeID on React Native. */
  nativeID?: string
  /**
   * What a wrapper writes to make this a trigger -- `Tooltip` positions
   * against the ref, opens on these handlers, and names its bubble with
   * `aria-describedby` (#1137). Forwarded to the element as given.
   */
  ref?: Ref<HTMLElement>
  onFocus?: FocusEventHandler<HTMLElement>
  onBlur?: FocusEventHandler<HTMLElement>
  onKeyDown?: KeyboardEventHandler<HTMLElement>
  onPointerEnter?: PointerEventHandler<HTMLElement>
  onPointerLeave?: PointerEventHandler<HTMLElement>
  'aria-describedby'?: string
  /** A roving tab stop, as `Toolbar` hands its items. */
  tabIndex?: number
  /**
   * What a sortable handle spreads (dnd-kit's `attributes` and `listeners`)
   * and what marks the open row in a list of buttons (#2501). Web only, as
   * `aria-controls` is: React Native has no equivalent to put them in.
   */
  onPointerDown?: PointerEventHandler<HTMLElement>
  'aria-roledescription'?: string
  'aria-pressed'?: AriaAttributes['aria-pressed']
  'aria-current'?: AriaAttributes['aria-current']
  /**
   * The same state `View` and `Pressable` take: a menu or disclosure trigger
   * says whether what it opens is open with `expanded` (#1704). Becomes
   * `aria-*` on the Web and `accessibilityState` on React Native.
   * `disabled` here disables the button as the `disabled` prop does.
   */
  accessibilityState?: UniversalProps['accessibilityState']
  /**
   * The id of what this button opens or changes, beside `expanded`. Web
   * only: React Native has no relationship between views to put it in, and
   * dropping it changes nothing that can be seen or pressed there.
   */
  'aria-controls'?: string
}

export function Button({
  className,
  children,
  onPress,
  accessibilityLabel,
  accessibilityLanguage,
  accessibilityHint,
  href,
  external,
  replace,
  prefetch,
  target,
  rel,
  download,
  testID,
  nativeID,
  accessibilityState: state,
  'aria-controls': controls,
  disabled: disabledProp,
  ...metadata
}: ButtonProps) {
  // Either spelling disables it, as the compiled element does.
  const disabled = state?.disabled === true ? true : disabledProp
  const data = {
    ...buttonDataProps(metadata),
    ...buttonTriggerProps(metadata, BUTTON_TRIGGER_PROPS_WEB),
    'aria-selected': state?.selected,
    'aria-checked': state?.checked,
    'aria-busy': state?.busy,
    'aria-expanded': state?.expanded,
    'aria-controls': controls,
  }
  if (href != null) {
    return (
      <HozoLink
        {...data}
        href={href}
        external={external}
        replace={replace}
        prefetch={prefetch}
        target={target}
        rel={rel}
        download={download}
        className={className}
        accessibilityLabel={accessibilityLabel}
        accessibilityLanguage={accessibilityLanguage}
        accessibilityHint={accessibilityHint}
        disabled={disabled}
        testID={testID}
        nativeID={nativeID}
        onPress={onPress as MouseEventHandler<HTMLAnchorElement>}
      >
        {children}
      </HozoLink>
    )
  }
  return (
    <>
      {hozoViewBase()}
      <button
        {...data}
        type="button"
        className={className}
        disabled={disabled}
        data-hozo-disabled={disabled ? '' : undefined}
        aria-disabled={disabled}
        data-hozo-pressable={onPress && !disabled ? '' : undefined}
        aria-label={accessibilityLabel}
        lang={accessibilityLanguage}
        aria-description={accessibilityHint}
        data-testid={testID}
        id={nativeID}
        onClick={onPress as MouseEventHandler<HTMLButtonElement>}
      >
        {children}
      </button>
    </>
  )
}
