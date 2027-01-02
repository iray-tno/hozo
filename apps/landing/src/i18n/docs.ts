import type { Locale } from '../lib/locale.ts'

const en = {
  siteTitle: 'Docs',
  overview: 'Overview',
  breadcrumb: 'Breadcrumb',
  props: 'All props:',
  preview: 'Web preview',
  chartHint: 'Enable JavaScript to draw and explore this chart.',
  rendered: 'Rendered by Hozo when this page was built. No JavaScript reaches the browser for it.',
  web: 'What the Web build writes',
  markup: 'Markup',
  native: 'What the React Native build writes',
  components: 'Components',
}
const ja: typeof en = {
  siteTitle: 'ドキュメント',
  overview: '概要',
  breadcrumb: 'パンくずリスト',
  props: 'すべてのプロパティ',
  preview: 'Web プレビュー',
  chartHint: 'グラフを表示して操作するには JavaScript を有効にしてください。',
  rendered: 'この例はビルド時に Hozo が描画したもので、ブラウザへの JavaScript の配信は不要です。',
  web: 'Web 向けの出力',
  markup: 'マークアップ',
  native: 'React Native 向けの出力',
  components: 'コンポーネント',
}

export const docs = { en, ja } satisfies Record<Locale, typeof en>
