import type { Locale } from '../lib/locale.ts'

const en = {
  title: 'Search — Hozo',
  description: "Search Hozo's documentation: guides, components, packages and reference.",
  heading: 'Search the docs',
  noscript: 'Search needs JavaScript. The ',
  docs: 'docs',
  sidebar: ' list every page in their sidebar.',
  notice: '',
  english: '',
}
const ja: typeof en = {
  title: '検索 — Hozo',
  description: 'Hozo の日本語ドキュメントを検索します。',
  heading: 'ドキュメントを検索',
  noscript: '検索には JavaScript が必要です。',
  docs: 'ドキュメント',
  sidebar: 'のサイドバーで全ページを確認できます。',
  notice: '日本語訳のあるページを検索します。',
  english: '英語版を検索する',
}

export const search = { en, ja } satisfies Record<Locale, typeof en>
