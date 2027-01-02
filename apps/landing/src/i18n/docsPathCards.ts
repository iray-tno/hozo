import type { Locale } from '../lib/locale.ts'

export interface DocsCardEntry {
  href: string
  title: string
  tag: string
  body: string
  cta: string
}

const en = {
  startCards: [
    {
      href: '/docs/getting-started/',
      title: 'Start with Hozo',
      tag: 'Full stack',
      body: 'Scaffold a new Web or Expo app in one command, or add the compiler plugin to Vite, Next.js, Metro, Astro, or TanStack Start.',
      cta: 'Choose your stack →',
    },
    {
      href: '/docs/components/',
      title: 'UI components',
      tag: '@hozo/ui',
      body: '59+ accessible components shipped as source so your build compiles them against your theme on Web, iOS, and Android.',
      cta: 'Browse components →',
    },
    {
      href: '/docs/standalone/',
      title: 'Use packages standalone',
      tag: 'No rewrite',
      body: 'Drop Charts, Maps, WebView, SVG, 2D Canvas, or Three.js into an existing React or React Native app—with or without the compiler.',
      cta: 'See standalone packages →',
    },
    {
      href: '/docs/migration/migration-audit/',
      title: 'Migrate or audit',
      tag: 'hozo dry-fit',
      body: 'Inspect an existing React Native app before touching a line of code, or migrate step by step from NativeWind or shadcn/ui.',
      cta: 'Run the migration audit →',
    },
  ] satisfies DocsCardEntry[],
  standaloneCards: [
    {
      href: '/docs/graphics-and-media/charts/',
      title: 'Charts',
      tag: '@hozo/charts',
      body: 'Accessible Bar, Line, Area, Scatter, Heatmap, Pie, Funnel, Treemap, and Sankey plots with keyboard navigation and data tables.',
      cta: 'Browser SVG & react-native-svg →',
    },
    {
      href: '/docs/graphics-and-media/maps/',
      title: 'Maps',
      tag: '@hozo/maps',
      body: 'Interactive MapLibre maps from one description, paired with a place list that screen readers and keyboards can walk.',
      cta: 'maplibre-gl & MapLibre RN →',
    },
    {
      href: '/docs/graphics-and-media/webview/',
      title: 'WebView',
      tag: '@hozo/webview',
      body: 'Embed external pages or sandboxed HTML with unified messaging, clear sandbox policies, and accessible titles.',
      cta: 'iframe & react-native-webview →',
    },
    {
      href: '/docs/graphics-and-media/svg/',
      title: 'Universal SVG',
      tag: '@hozo/svg',
      body: 'One Svg namespace, Icon primitive, and cross-platform SVG filters across Web and React Native.',
      cta: 'DOM SVG & react-native-svg / Skia →',
    },
    {
      href: '/docs/graphics-and-media/canvas/',
      title: '2D Canvas',
      tag: '@hozo/canvas',
      body: 'Declarative retained-mode 2D scenes with vector shapes, triangle meshes, hit-testing, and keyboard focus.',
      cta: 'Canvas 2D & React Native Skia →',
    },
    {
      href: '/docs/graphics-and-media/three/',
      title: 'Three.js & 3D',
      tag: '@hozo/three',
      body: 'Portable 3D projection on Web and Native alongside dedicated WebGL, WebGPU, and React Three Fiber entry points.',
      cta: 'Portable Canvas, WebGL & WebGPU →',
    },
    {
      href: '/docs/graphics-and-media/commit-graph/',
      title: 'Commit graph',
      tag: '@hozo/commit-graph',
      body: 'A commit history with its branches and merges drawn beside it, and your own rows, dots and details.',
      cta: 'Browser SVG & react-native-svg →',
    },
  ] satisfies DocsCardEntry[],
}

const ja: typeof en = {
  startCards: [
    {
      href: '/docs/getting-started/',
      title: 'Hozo を導入する',
      tag: 'フル活用',
      body: '1 コマンドで Web / Expo アプリを作成するか、既存の Vite・Next.js・Metro・Astro・TanStack Start にプラグインを追加します。',
      cta: '導入手順を見る →',
    },
    {
      href: '/docs/components/',
      title: 'UI コンポーネント',
      tag: '@hozo/ui',
      body: 'ソース配布の 59 以上のアクセシブルなコンポーネント。自分のテーマに合わせて Web・iOS・Android 向けにビルドできます。',
      cta: 'コンポーネントを見る →',
    },
    {
      href: '/docs/standalone/',
      title: 'パッケージを単独で使う',
      tag: '全体移行なし',
      body: 'グラフ、地図、WebView、SVG、2D Canvas、Three.js だけを既存の React / React Native アプリにそのまま追加できます。',
      cta: '単独利用ガイドを見る →',
    },
    {
      href: '/docs/migration/migration-audit/',
      title: '既存アプリを診断・移行する',
      tag: 'hozo dry-fit',
      body: 'コードを変えずに既存の React Native アプリを解析し、NativeWind や shadcn/ui から段階的に移行できます。',
      cta: '移行前の調査を見る →',
    },
  ],
  standaloneCards: [
    {
      href: '/docs/graphics-and-media/charts/',
      title: 'グラフ',
      tag: '@hozo/charts',
      body: '棒・折れ線・散布図・ヒートマップ・円・ファネル・サンキーなど。キーボード操作、要約、データ表を標準で備えます。',
      cta: 'ブラウザ SVG / react-native-svg →',
    },
    {
      href: '/docs/graphics-and-media/maps/',
      title: '地図',
      tag: '@hozo/maps',
      body: '共通の記述で MapLibre 地図を描画し、スクリーンリーダーやキーボードでたどれる地点一覧をあわせて提供します。',
      cta: 'maplibre-gl / MapLibre RN →',
    },
    {
      href: '/docs/graphics-and-media/webview/',
      title: 'WebView',
      tag: '@hozo/webview',
      body: '外部ページやサンドボックス付き HTML の埋め込み、双方向メッセージングを Web と Native で統一します。',
      cta: 'iframe / react-native-webview →',
    },
    {
      href: '/docs/graphics-and-media/svg/',
      title: '共通 SVG',
      tag: '@hozo/svg',
      body: 'Web と React Native で同じ Svg 名前空間、Icon、クロスプラットフォーム SVG フィルターを使えます。',
      cta: 'DOM SVG / react-native-svg・Skia →',
    },
    {
      href: '/docs/graphics-and-media/canvas/',
      title: '2D キャンバス',
      tag: '@hozo/canvas',
      body: '図形・三角形メッシュ・ヒットテスト・キーボードフォーカスを備えた保持型の 2D シーンを JSX で記述できます。',
      cta: 'Canvas 2D / React Native Skia →',
    },
    {
      href: '/docs/graphics-and-media/three/',
      title: 'Three.js と 3D',
      tag: '@hozo/three',
      body: 'Web と Native で動く共通投影に加え、WebGL・WebGPU・React Three Fiber の専用エントリを用意しています。',
      cta: '共通投影 / WebGL / WebGPU →',
    },
    {
      href: '/docs/graphics-and-media/commit-graph/',
      title: 'コミットグラフ',
      tag: '@hozo/commit-graph',
      body: 'コミット履歴の横に分岐とマージの線を描きます。行の内容、点、詳細は自由に差し替えられます。',
      cta: 'ブラウザ SVG / react-native-svg →',
    },
  ],
}

export const docsPathCards = { en, ja } satisfies Record<Locale, typeof en>
