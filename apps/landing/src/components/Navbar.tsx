import { Link, Nav, Text, View } from '@hozo/core'
// The published version, read from the package that carries it rather than
// written here. The badge said "v0.0.0 prototype" through the first release,
// because it was a string nobody had a reason to revisit.
import { version } from '../../../../packages/core/package.json'
import { type Locale, localBase } from '../lib/locale'
import { BrandMark } from './BrandMark.tsx'

const en = {
  docs: 'Docs',
  conformance: 'Conformance',
  reports: 'Reports',
  search: 'Search',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    docs: 'ガイド',
    conformance: '適合状況',
    reports: 'レポート',
    search: '検索',
  },
}

export interface NavbarProps {
  locale?: Locale
  baseUrl?: string
}

// The site's pages, and only those.
//
// Six in-page section anchors used to sit beside these, revealed at wider
// breakpoints, and at common laptop widths the row outgrew its container:
// `whitespace-nowrap` kept the links on one line and the overflow ran under
// the GitHub button. The sections are one scroll away on the page they
// belong to; the header holds what is not.
//
// Five links written out rather than mapped from a table: a class name
// assembled in a template literal cannot be read at build time, and the
// header would lose its compiled styles to the runtime candidate sheet.
export function Navbar({ locale = 'en', baseUrl = '' }: NavbarProps) {
  const copy = messages[locale]
  const cleanBase = baseUrl ? baseUrl.replace(/\/$/, '') : ''
  const homeUrl = `${localBase(cleanBase, locale)}/`

  return (
    <View
      role="banner"
      className="fixed top-0 left-0 right-0 z-50 border-b border-hinoki/18 bg-yakisugi-950/92 backdrop-blur-md"
    >
      <View className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-12 sm:h-14 md:h-16 flex flex-row items-center justify-between gap-4">
        <View className="flex flex-row items-center gap-3 shrink-0">
          <Link href={homeUrl} className="flex flex-row items-center gap-2 group">
            <BrandMark />
            <Text className="hidden sm:inline-flex text-xs px-2 py-0.5 rounded-full bg-hinoki/10 text-hinoki border border-hinoki/18 font-medium">
              {`v${version}`}
            </Text>
          </Link>
        </View>

        <Nav className="hidden md:flex md:flex-row items-center gap-5 lg:gap-7 min-w-0 text-sm font-semibold whitespace-nowrap">
          <Link
            href={`${localBase(cleanBase, locale)}/docs/`}
            className="text-shikkui hover:text-hinoki-light flex flex-row items-center gap-1.5 transition-colors shrink-0"
          >
            <View className="w-2 h-2 rounded-full bg-shikkui" />
            <Text>{copy.docs}</Text>
          </Link>
          <Link
            href={`${cleanBase}/conformance/`}
            className="text-hinoki hover:text-hinoki-light flex flex-row items-center gap-1.5 transition-colors shrink-0"
          >
            <View className="w-2 h-2 rounded-full bg-hinoki" />
            <Text>{copy.conformance}</Text>
          </Link>
          <Link
            href={`${cleanBase}/repl/`}
            className="text-bengara hover:text-bengara-hover flex flex-row items-center gap-1.5 transition-colors shrink-0"
          >
            <View className="w-2 h-2 rounded-full bg-bengara" />
            <Text>REPL</Text>
          </Link>
          <Link
            href={`${cleanBase}/storybook/`}
            className="text-tatami-light hover:text-shikkui flex flex-row items-center gap-1.5 transition-colors shrink-0"
          >
            <View className="w-2 h-2 rounded-full bg-tatami" />
            <Text>Storybook</Text>
          </Link>
          <Link
            href={`${cleanBase}/reports/`}
            className="text-hinoki-light hover:text-shikkui flex flex-row items-center gap-1.5 transition-colors shrink-0"
          >
            <View className="w-2 h-2 rounded-full bg-hinoki-light" />
            <Text>{copy.reports}</Text>
          </Link>
        </Nav>

        <View className="flex flex-row items-center gap-2 sm:gap-3 shrink-0">
          <Link
            href={`${localBase(cleanBase, locale)}/docs/`}
            className="inline-flex flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-bengara hover:bg-bengara-hover text-shikkui shadow-sm transition-all md:hidden"
          >
            <Text>{copy.docs}</Text>
          </Link>
          <Link
            href={`${cleanBase}/repl/`}
            className="inline-flex flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-yakisugi-800 hover:bg-yakisugi-700 text-shikkui border border-hinoki/18 transition-all md:hidden"
          >
            <Text>REPL</Text>
          </Link>
          {/* A link, not a dialog: these pages ship no script (search.astro). */}
          <Link
            href={`${localBase(cleanBase, locale)}/search/`}
            aria-label={locale === 'ja' ? 'ドキュメントを検索' : 'Search the docs'}
            className="inline-flex flex-row items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-yakisugi-800 hover:bg-yakisugi-700 text-shikkui border border-hinoki/18 hover:border-hinoki/35 transition-all"
          >
            <svg
              className="w-4 h-4 text-hinoki"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            <Text className="hidden lg:inline">{copy.search}</Text>
          </Link>
          <Link
            href="https://github.com/iray-tno/hozo"
            aria-label={locale === 'ja' ? 'GitHub で Hozo を見る' : 'Hozo on GitHub'}
            className="inline-flex flex-row items-center gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-yakisugi-800 hover:bg-yakisugi-700 text-shikkui border border-hinoki/18 hover:border-hinoki/35 transition-all"
          >
            <svg
              className="w-4 h-4 fill-current text-hinoki"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <Text className="hidden sm:inline md:hidden lg:inline">GitHub</Text>
          </Link>
        </View>
      </View>
    </View>
  )
}
