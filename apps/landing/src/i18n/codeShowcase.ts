import type { Locale } from '../lib/locale.ts'

const en = {
  compare: 'Side-by-Side Lowering',
  title: 'One Source, Two True Primitives',
  description:
    'From a single universal component, Hozo lowers directly to genuine Semantic HTML and CSS on the Web, and native React Native primitives and StyleSheet on Mobile.',
  source: 'Universal Source: NotificationCard.tsx',
  web: 'Web Lowering (DOM + CSS + W3C ARIA)',
  wrapper: 'No RNW Wrapper',
  native: 'Native Lowering (Fabric / StyleSheet)',
}
const ja: typeof en = {
  compare: 'コンパイル結果を比較',
  title: 'ひとつのソースから、2 つの UI へ',
  description:
    '同じコンポーネントを、Web 向けには意味のある HTML と CSS に、モバイル向けには React Native の基本コンポーネントと StyleSheet に変換します。',
  source: '共通のソースコード・NotificationCard.tsx',
  web: 'Web 向けの出力（DOM + CSS + W3C ARIA）',
  wrapper: 'React Native for Web 不要',
  native: 'ネイティブ向けの出力（Fabric / StyleSheet）',
}

export const codeShowcase = { en, ja } satisfies Record<Locale, typeof en>
