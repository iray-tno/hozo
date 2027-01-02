import type { Locale } from '../lib/locale.ts'

const en = {
  tagline: '| Universal UI Framework',
  license: 'Hozo Contributors. MIT Licensed.',
  breadcrumb: 'Breadcrumb',
}
const ja: typeof en = {
  tagline: '| ユニバーサル UI フレームワーク',
  license: 'Hozo Contributors. MIT ライセンス',
  breadcrumb: 'パンくずリスト',
}

export const footer = { en, ja } satisfies Record<Locale, typeof en>
