// How Hozo's own strings and locale reach an application's i18n library
// (decision 008).
//
// Hozo does not translate. Applications already have a library for that --
// i18next, react-intl, Lingui -- with plural rules, interpolation and
// catalogues, and Hozo's strings belong in the same catalogue as the rest.
// So this is only the connection: a context carrying `locale`, `dir` and a
// `translate` function, the English every component falls back to, and two
// adapters that are a few lines each and typed structurally, so no
// `@hozo/*` package depends on any library.
//
// Platform-neutral on purpose: one file, imported by both entry points, so a
// provider on one side is the same object on the other.

import { createContext, createElement, type ReactNode, useCallback, useContext } from 'react'
import type { HozoMessageKey } from './messages/all.ts'
import { type HozoBaseMessageKey, hozoBaseMessages } from './messages/base.ts'

export type HozoMessageParams = Readonly<Record<string, string | number>>

export interface HozoI18n {
  /** BCP 47. Used for `Intl`: dates, numbers, the first day of the week. */
  locale?: string
  /**
   * Which way the content runs. Read by behaviours that cannot ask the
   * platform; never applied. The Web's direction is `<html dir>` and
   * Native's is `I18nManager`, and both are the application's to set.
   */
  dir?: 'ltr' | 'rtl'
  /**
   * The project's translation of `key`. `fallback` is Hozo's English with
   * `params` already filled in, for a library that shows its default when a
   * key is missing.
   */
  translate?: (key: HozoMessageKey, params: HozoMessageParams, fallback: string) => string
}

const HozoI18nContext = createContext<HozoI18n>({})

export interface HozoI18nProviderProps {
  value: HozoI18n
  children?: ReactNode
}

/**
 * Puts a project's i18n where Hozo's components can read it.
 *
 * Give it a new `value` when the language changes -- `useMemo` on the
 * language -- and every Hozo string below re-renders in it.
 */
export function HozoI18nProvider({ value, children }: HozoI18nProviderProps) {
  return createElement(HozoI18nContext.Provider, { value }, children)
}

export function useHozoI18n(): HozoI18n {
  return useContext(HozoI18nContext)
}

function interpolate(template: string, params: HozoMessageParams): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  )
}

/** Resolves one of Hozo's strings to the text to show. */
export type HozoMessageResolver<Key extends HozoMessageKey = HozoBaseMessageKey> = (
  key: Key,
  params?: HozoMessageParams,
) => string

/** A component's own English, such as `hozoDataGridMessages`. */
export type HozoMessages = Readonly<Partial<Record<HozoMessageKey, string>>>

/** Hozo's English from `messages`: what a helper outside React says when given no resolver. */
export function englishHozoMessagesFrom<const Messages extends HozoMessages>(
  messages: Messages,
): HozoMessageResolver<keyof Messages & HozoMessageKey> {
  return (key, params = {}) => interpolate(messages[key] as string, params)
}

/** Hozo's English for `key`, for the words that are not in a component's own file. */
export const englishHozoMessage: HozoMessageResolver = (key, params = {}) =>
  interpolate(hozoBaseMessages[key], params)

type MessageFunction<Key extends HozoMessageKey> = (
  key: Key,
  params?: HozoMessageParams,
  explicit?: string,
) => string

/**
 * A function resolving one of Hozo's strings: the component's own prop if
 * there is one, then the project's translation, then Hozo's English.
 *
 * A component whose words are in a file of their own passes them, so that they
 * load with it: `useHozoMessage(hozoDataGridMessages)`.
 */
export function useHozoMessage<const Messages extends HozoMessages>(
  messages: Messages,
): MessageFunction<keyof Messages & HozoMessageKey>
// Last, because `ReturnType<typeof useHozoMessage>` reads the last overload.
export function useHozoMessage(): MessageFunction<HozoBaseMessageKey>
export function useHozoMessage(
  messages: HozoMessages = hozoBaseMessages,
): MessageFunction<HozoMessageKey> {
  const { translate } = useHozoI18n()
  return useCallback(
    (key, params = {}, explicit) => {
      if (explicit !== undefined) return explicit
      const fallback = interpolate(messages[key] as string, params)
      return translate ? translate(key, params, fallback) : fallback
    },
    [messages, translate],
  )
}

/** The part of an i18next instance this reads. */
export interface I18nextLike {
  t(key: string, options?: Record<string, unknown>): string
  language?: string
  dir?(language?: string): 'ltr' | 'rtl'
}

/**
 * Hozo's i18n from an i18next instance: Hozo's keys are i18next keys, and
 * Hozo's English is i18next's `defaultValue`.
 */
export function fromI18next(i18n: I18nextLike): HozoI18n {
  return {
    locale: i18n.language,
    dir: i18n.dir?.(i18n.language),
    translate: (key, params, fallback) => i18n.t(key, { ...params, defaultValue: fallback }),
  }
}

/**
 * Escapes an already-interpolated fallback string as a literal ICU MessageFormat
 * message (`'` becomes `''`; `{`, `}`, and `#` are single-quoted), so a dynamic
 * value such as a filename `{draft}.pdf` or `O'Brien's.pdf` never throws an ICU
 * syntax or missing-variable error when a key is absent from a react-intl
 * catalogue.
 */
function escapeIcuLiteral(text: string): string {
  return text.replace(/'/g, "''").replace(/[{}#]/g, "'$&'")
}

/** The part of a react-intl `IntlShape` this reads. */
export interface ReactIntlLike {
  formatMessage(
    descriptor: { id: string; defaultMessage?: string },
    values?: Record<string, string | number>,
  ): string
  locale?: string
}

/**
 * Hozo's i18n from react-intl: Hozo's keys are message ids, and Hozo's
 * pre-interpolated English is passed as an ICU-escaped `defaultMessage`.
 */
export function fromReactIntl(intl: ReactIntlLike): HozoI18n {
  return {
    locale: intl.locale,
    translate: (key, params, fallback) =>
      intl.formatMessage({ id: key, defaultMessage: escapeIcuLiteral(fallback) }, params),
  }
}
