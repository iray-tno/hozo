export type Locale = 'en' | 'ja'

// Only the home page and Starlight routes have localized counterparts.
export function localBase(base: string, locale: Locale) {
  return locale === 'en' ? base : `${base}/${locale}`
}
