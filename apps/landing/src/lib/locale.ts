// Register a language here when its home, search and docs routes are ready.
export const languages = [
  { lang: 'en', label: 'English', selectorLabel: 'Language' },
  { lang: 'ja', label: '日本語', selectorLabel: '言語' },
] as const

export type Locale = (typeof languages)[number]['lang']
export const defaultLocale = 'en' satisfies Locale

// Only the home page and Starlight routes have localized counterparts.
export function localBase(base: string, locale: Locale) {
  return locale === defaultLocale ? base : `${base}/${locale}`
}

export function resolveLocale(value?: string): Locale {
  return languages.find(({ lang }) => lang === value)?.lang ?? defaultLocale
}
