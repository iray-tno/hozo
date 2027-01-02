import type { Locale } from '../lib/locale.ts'

const en = {
  domains: 'Domains',
  title: 'Beyond Boxes and Text',
  description:
    '3D, a 2D canvas, SVG, Tailwind and StyleX, on the same primitives and the same compiler. Each has a live page.',
  three: 'Scenes on WebGL and WebGPU, with a bounded Native GPU path.',
  canvas: 'Charts and heatmaps: HTML5 Canvas on the Web, Skia on Native.',
  svg: 'One SVG source, DOM SVG on the Web and react-native-svg on Native, filters included.',
  tailwind: 'Classes and state variants resolved at build time on both platforms.',
  stylex: "Meta's StyleX read into the same compiler, beside Tailwind.",
  conformance:
    'How far the output matches Tailwind, React Native and WAI-ARIA, and where it does not.',
  canvasTitle: '2D Canvas',
  svgTitle: 'Universal SVG',
  tailwindTitle: 'Tailwind, compiled',
  stylexTitle: 'StyleX, compiled',
  conformanceTitle: 'Conformance Matrix',
  snapshot: 'snapshot from CI',
}
const ja: typeof en = {
  domains: '対応分野',
  title: 'レイアウトとテキストのその先へ',
  description:
    '共通の基本要素とコンパイラで 3D、2D Canvas、SVG、Tailwind、StyleX を扱えます。各ページで実際の動作を確認できます。',
  three: 'WebGL と WebGPU で描画します。ネイティブ GPU にも一部対応しています。',
  canvas: 'Web では HTML5 Canvas、ネイティブでは Skia でグラフやヒートマップを描きます。',
  svg: 'フィルターも含め、同じ SVG を Web の DOM SVG とネイティブの react-native-svg に変換します。',
  tailwind: 'どちらの環境でも、クラスと状態ごとのスタイルをビルド時に解決します。',
  stylex: 'Tailwind と同じコンパイラで Meta の StyleX も扱えます。',
  conformance: 'Tailwind、React Native、WAI-ARIA との一致点と相違点を確認できます。',
  canvasTitle: '2D キャンバス',
  svgTitle: '共通の SVG',
  tailwindTitle: 'Tailwind の変換',
  stylexTitle: 'StyleX の変換',
  conformanceTitle: '適合状況一覧',
  snapshot: 'CI の測定結果',
}

export const domainShowcase = { en, ja } satisfies Record<Locale, typeof en>
