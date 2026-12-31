import { Link, Nav, Text } from '@hozo/core'
import { type Locale, localBase } from '../lib/locale'

const en = {
  docs: 'Documentation',
  start: 'Getting started',
  tryHozo: 'Try Hozo',
  repl: 'Interactive REPL',
  reports: 'Test Reports (Allure)',
  conformance: 'Conformance Matrix',
  repo: 'GitHub Repository',
  proposal: 'Proposal (JP)',
  license: 'MIT License',
}
const messages: Record<Locale, typeof en> = {
  en,
  ja: {
    docs: 'ドキュメント',
    start: 'はじめに',
    tryHozo: 'Hozo を試す',
    repl: 'REPL で試す',
    reports: 'テストレポート（Allure）',
    conformance: '適合状況一覧',
    repo: 'GitHub リポジトリ',
    proposal: '提案書（日本語）',
    license: 'MIT ライセンス',
  },
}

export interface SiteLinksProps {
  locale?: Locale
  baseUrl?: string
}

// Every page of the site, in one row: the landing's footer and the /docs
// footer both render it, so the two halves of the site name the same
// places. Its colours are the landing's tokens, which /docs rebinds to
// Starlight's (src/styles/docs.css), so the row follows Starlight's light
// and dark themes there without a second copy of it.
export function SiteLinks({ locale = 'en', baseUrl = '' }: SiteLinksProps) {
  const copy = messages[locale]
  const cleanBase = baseUrl ? baseUrl.replace(/\/$/, '') : ''

  return (
    <Nav
      accessibilityLabel={locale === 'ja' ? 'サイト内リンク' : 'Site'}
      className="flex flex-row flex-wrap items-center justify-center sm:justify-start gap-x-6 gap-y-3 pt-6 border-t border-hinoki/18 text-xs font-medium"
    >
      <Link
        href={`${localBase(cleanBase, locale)}/docs/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.docs}</Text>
      </Link>
      <Link
        href={`${localBase(cleanBase, locale)}/docs/getting-started/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.start}</Text>
      </Link>
      <Link
        href={`${localBase(cleanBase, locale)}/#try-hozo`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.tryHozo}</Text>
      </Link>
      <Link
        href={`${cleanBase}/repl/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.repl}</Text>
      </Link>
      <Link
        href={`${cleanBase}/storybook/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>Storybook</Text>
      </Link>
      <Link
        href={`${cleanBase}/reports/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.reports}</Text>
      </Link>
      <Link
        href={`${cleanBase}/conformance/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.conformance}</Text>
      </Link>
      <Link
        href={`${cleanBase}/three/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>Three.js (3D)</Text>
      </Link>
      <Link
        href={`${cleanBase}/canvas/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{locale === 'ja' ? '2D キャンバス' : '2D Canvas'}</Text>
      </Link>
      <Link
        href={`${cleanBase}/svg/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{locale === 'ja' ? '共通の SVG' : 'Universal SVG'}</Text>
      </Link>
      <Link
        href={`${cleanBase}/tailwind/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{locale === 'ja' ? 'Tailwind の事前コンパイル' : 'Tailwind AOT'}</Text>
      </Link>
      <Link
        href={`${cleanBase}/stylex/`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>StyleX</Text>
      </Link>
      {/* For a language model: the docs as plain text (src/pages/llms.txt.ts). */}
      <Link
        href={`${cleanBase}/llms.txt`}
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>llms.txt</Text>
      </Link>
      <Link
        href="https://github.com/iray-tno/hozo"
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.repo}</Text>
      </Link>
      <Link
        href="https://github.com/iray-tno/hozo/blob/main/docs/proposal.md"
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.proposal}</Text>
      </Link>
      <Link
        href="https://github.com/iray-tno/hozo/blob/main/LICENSE"
        className="no-underline hover:underline hover:text-hinoki-light text-shikkui-muted transition-colors"
      >
        <Text>{copy.license}</Text>
      </Link>
    </Nav>
  )
}
