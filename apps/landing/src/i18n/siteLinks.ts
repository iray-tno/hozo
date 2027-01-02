import type { Locale } from '../lib/locale.ts'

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
  site: 'Site',
  canvas: '2D Canvas',
  svg: 'Universal SVG',
  tailwind: 'Tailwind AOT',
}
const ja: typeof en = {
  docs: 'ドキュメント',
  start: 'はじめに',
  tryHozo: 'Hozo を試す',
  repl: 'REPL で試す',
  reports: 'テストレポート（Allure）',
  conformance: '適合状況一覧',
  repo: 'GitHub リポジトリ',
  proposal: '提案書（日本語）',
  license: 'MIT ライセンス',
  site: 'サイト内リンク',
  canvas: '2D キャンバス',
  svg: '共通の SVG',
  tailwind: 'Tailwind の事前コンパイル',
}

export const siteLinks = { en, ja } satisfies Record<Locale, typeof en>
