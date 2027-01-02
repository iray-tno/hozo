import type { Locale } from '../lib/locale.ts'

const en = {
  eyebrow: 'Standalone packages',
  title: 'Use Only What You Need',
  description:
    'You do not have to adopt Hozo for an entire project. These six packages drop straight into an existing React or React Native app—with no compiler required, and optional build-time optimizations if you add the Hozo plugin later.',
  chartsTitle: 'Charts',
  charts:
    'Accessible Bar, Line, Area, Scatter, Heatmap, Pie, and Sankey plots with keyboard exploration and data tables.',
  mapsTitle: 'Maps',
  maps: 'Interactive MapLibre maps on Web and Native from one description, with a place list screen readers can walk.',
  webviewTitle: 'WebView',
  webview:
    'An iframe on the Web and react-native-webview on Native, with sandboxing and unified messaging.',
  svgTitle: 'Universal SVG',
  svg: 'One Svg namespace, Icon primitive, and cross-platform SVG filters over DOM SVG and react-native-svg.',
  canvasTitle: '2D Canvas',
  canvas: 'Declarative retained-mode 2D scenes and triangle meshes on Canvas 2D and Native Skia.',
  threeTitle: 'Three.js & 3D',
  three:
    'Portable 3D projection onto Canvas alongside WebGL, WebGPU, and React Three Fiber entry points.',
  standaloneGuide: 'Compare standalone vs. compiler plugin →',
  demosLabel: 'Live compiler & rendering demos:',
  tailwindTitle: 'Tailwind AOT',
  stylexTitle: 'StyleX',
  conformanceTitle: 'Conformance Matrix',
}
const ja: typeof en = {
  eyebrow: '単独で使えるパッケージ',
  title: '全部入れなくても、必要な部品だけ使える',
  description:
    'プロジェクト全体を Hozo に移行しなくても大丈夫です。次の 6 パッケージはコンパイラなしで既存の React / React Native アプリにそのまま追加でき、後からプラグインを 1 行足せばビルド時最適化も有効になります。',
  chartsTitle: 'グラフ',
  charts:
    '棒・折れ線・散布図・ヒートマップ・円・サンキーなどを共通 API で描画。キーボード操作とデータ表を標準装備。',
  mapsTitle: '地図',
  maps: '共通の記述で MapLibre 地図を Web と Native に表示。スクリーンリーダーでたどれる地点一覧も備えます。',
  webviewTitle: 'WebView',
  webview:
    'Web の iframe と Native の react-native-webview を統一。サンドボックス設定や双方向通信にも対応。',
  svgTitle: '共通の SVG',
  svg: '共通の Svg 名前空間、Icon、クロスプラットフォーム SVG フィルターを DOM SVG と react-native-svg で描画。',
  canvasTitle: '2D キャンバス',
  canvas:
    'Canvas 2D と Native Skia で描画する保持型 2D シーン。図形や三角形メッシュ、フォーカス管理に対応。',
  threeTitle: 'Three.js と 3D',
  three:
    'Web と Native で動く共通 3D 投影に加え、WebGL・WebGPU・React Three Fiber の専用エントリを提供。',
  standaloneGuide: '単独利用ガイドとコンパイラ併用時の違いを見る →',
  demosLabel: 'コンパイル・描画のライブデモ:',
  tailwindTitle: 'Tailwind の変換',
  stylexTitle: 'StyleX の変換',
  conformanceTitle: '適合状況一覧',
}

export const domainShowcase = { en, ja } satisfies Record<Locale, typeof en>
