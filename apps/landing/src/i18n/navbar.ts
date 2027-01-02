import type { Locale } from '../lib/locale.ts'

const en = {
  docs: 'Docs',
  conformance: 'Conformance',
  reports: 'Reports',
  search: 'Search',
  searchLabel: 'Search the docs',
  github: 'Hozo on GitHub',
}
const ja: typeof en = {
  docs: 'ガイド',
  conformance: '適合状況',
  reports: 'レポート',
  search: '検索',
  searchLabel: 'ドキュメントを検索',
  github: 'GitHub で Hozo を見る',
}

export const navbar = { en, ja } satisfies Record<Locale, typeof en>
