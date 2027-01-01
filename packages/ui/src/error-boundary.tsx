/**
 * An error boundary whose fallback wears the theme, and that fallback on its
 * own.
 *
 * The boundary is `@hozo/core`'s, and this adds nothing to what it does: it
 * only chooses `ErrorFallback` when the caller passes no `fallback`. Core's
 * own default is a bare one built from the host alone, because core has no
 * theme to wear (decision 017). Here there is one, and a fallback that looks
 * like the rest of the app is what a caller who passes nothing wants.
 *
 * If this fallback throws -- because the failure is in the theme or the
 * style engine it is drawn with -- core's bare fallback replaces it, so a
 * caller still never gets a blank window.
 *
 * `ErrorFallback` is exported for the caller who wants most of it: another
 * title, a sentence that says what to do next, or a second action ("Go
 * home", "Contact support") beside "Try again". Wrapping it is cheaper than
 * writing a fallback from nothing, and keeps its announcement and its look.
 *
 * The text goes through Hozo's i18n connection, unlike the bare fallback's,
 * which cannot depend on Hozo.
 */

import {
  ErrorBoundary as Boundary,
  type ErrorBoundaryProps as BoundaryProps,
  cx,
  describeError,
  type FallbackProps,
  Heading,
  hozoBaseMessages,
  Text,
  useHozoI18n,
  View,
} from '@hozo/core'
import { Alert as AlertPattern } from '@hozo/patterns'
import type { ReactNode } from 'react'
import { HozoButton } from './button.tsx'

export interface HozoErrorFallbackProps extends FallbackProps {
  /** Default: "Something went wrong", translatable as `hozo.errorBoundary.title`. */
  title?: string
  /** What happened and what to do next. Default: `hozo.errorBoundary.message`. */
  message?: ReactNode
  /** The reset button's text. Default: "Try again", as `hozo.errorBoundary.retry`. */
  retryLabel?: string
  /** More actions, after "Try again": a link home, a way to contact support. */
  actions?: ReactNode
  /**
   * Shows what was thrown under the message. Off by default: a production
   * message is noise to a user and can name what an app would rather not
   * show, and React already logs the error in development.
   */
  details?: boolean
  className?: string
}

const box =
  'flex flex-col gap-3 rounded-hozo-panel border border-hozo-border bg-hozo-surface text-hozo-text-body p-6'
const title = 'text-lg leading-7 font-semibold text-hozo-text'
const message = 'text-sm text-hozo-text-body'
const detail = 'font-mono text-xs text-hozo-text-subtle'
const row = 'flex flex-row flex-wrap gap-2'

/**
 * The title and message sit in an assertive alert, so a reader says them
 * when they replace what was there; on React Native the pattern announces
 * them. Focus is left alone: a boundary around one widget should not pull
 * the reader away from the rest of the page.
 */
export function HozoErrorFallback({
  error,
  reset,
  title: titleText,
  message: messageText,
  retryLabel,
  actions,
  details = false,
  className,
}: HozoErrorFallbackProps) {
  const { translate } = useHozoI18n()
  const say = (
    key: 'hozo.errorBoundary.title' | 'hozo.errorBoundary.message' | 'hozo.errorBoundary.retry',
  ) => (translate ? translate(key, {}, hozoBaseMessages[key]) : hozoBaseMessages[key])
  return (
    <View className={cx(box, className)}>
      <AlertPattern live="assertive">
        <Heading level={2} className={title}>
          {titleText ?? say('hozo.errorBoundary.title')}
        </Heading>
        <Text className={message}>{messageText ?? say('hozo.errorBoundary.message')}</Text>
      </AlertPattern>
      {details ? <Text className={detail}>{describeError(error).message}</Text> : null}
      <View className={row}>
        <HozoButton tone="accent" onPress={reset}>
          {retryLabel ?? say('hozo.errorBoundary.retry')}
        </HozoButton>
        {actions}
      </View>
    </View>
  )
}

/**
 * `@hozo/core`'s `ErrorBoundary`, with `ErrorFallback` as the fallback when
 * none is passed. Every other prop is core's: `onError` at the root sees
 * what every boundary inside it catches, so one reporter is enough.
 */
export function HozoErrorBoundary({ fallback, ...rest }: BoundaryProps) {
  // `undefined` only: `fallback={null}` asks for nothing to be shown, and
  // that is a choice, not a missing prop.
  return (
    <Boundary
      {...rest}
      fallback={fallback === undefined ? (props) => <HozoErrorFallback {...props} /> : fallback}
    />
  )
}

export {
  type BoundaryProps as ErrorBoundaryProps,
  type BoundaryProps as HozoErrorBoundaryProps,
  HozoErrorBoundary as ErrorBoundary,
  HozoErrorFallback as ErrorFallback,
  type HozoErrorFallbackProps as ErrorFallbackProps,
}
