import mdx from '@astrojs/mdx'
import react from '@astrojs/react'
import starlight from '@astrojs/starlight'
import { hozo } from '@hozo/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { checkPagefind } from './scripts/check-pagefind.mjs'
import { COMPONENT_GROUPS, pagesInGroup } from './scripts/component-pages.mjs'
import { docsMarkdown } from './src/lib/docs-markdown.ts'

import { defaultLocale, languages } from './src/lib/locale.ts'

const base = process.env.BASE_PATH || '/hozo'

const groupLabelsJa = {
  'Buttons and menus': 'ボタンとメニュー',
  'Forms and text fields': 'フォームとテキスト入力',
  Choices: '選択',
  'Dates and times': '日付と時刻',
  Overlays: 'オーバーレイ',
  Navigation: 'ナビゲーション',
  'Status and feedback': '状態とフィードバック',
  'Layout and content': 'レイアウトとコンテンツ',
}

// https://astro.build/config
export default defineConfig({
  site: process.env.SITE || 'https://iray-tno.github.io',
  base,
  // Starlight turns on prefetch for every page unless told otherwise, which
  // puts a script on pages whose point is that they ship none (check-build).
  prefetch: false,
  // Pages that moved keep their old address working. Astro does not put the
  // base in front of a redirect's destination, so it is written here.
  redirects: { '/docs/guides/a2ui/': `${base}/docs/renderers/a2ui/` },
  markdown: { processor: docsMarkdown(base) },
  integrations: [
    // Before mdx(): Starlight adds its own only when none is listed, and
    // the landing's pages need the one configured here either way.
    starlight({
      defaultLocale: 'root',
      routeMiddleware: './src/lib/docs-locale.ts',
      locales: Object.fromEntries(
        languages.map(({ lang, label }) => [
          lang === defaultLocale ? 'root' : lang,
          { lang, label },
        ]),
      ),
      expressiveCode: false,
      title: 'Hozo',
      description:
        'A universal UI framework for React Native, compiled by Rust: native semantics on every platform, first-class accessibility, and diagnostics and guardrails for humans and AI agents alike.',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/iray-tno/hozo' }],
      editLink: { baseUrl: 'https://github.com/iray-tno/hozo/edit/main/apps/landing/' },
      // The landing owns the site's 404 and its home page; Starlight owns /docs.
      disable404Route: true,
      components: {
        Head: './src/components/DocsHead.astro',
        SiteTitle: './src/components/DocsSiteTitle.astro',
        PageTitle: './src/components/DocsPageTitle.astro',
        Footer: './src/components/DocsFooter.astro',
      },
      customCss: ['./src/styles/docs.css'],
      sidebar: [
        {
          label: 'Start here',
          translations: { ja: 'はじめに' },
          items: [
            { label: 'Overview', translations: { ja: '概要' }, slug: 'docs' },
            {
              label: 'Use packages standalone',
              translations: { ja: 'パッケージを単独で使う' },
              slug: 'docs/standalone',
            },
            {
              label: 'Getting started',
              translations: { ja: '導入手順' },
              collapsed: true,
              items: [{ autogenerate: { directory: 'docs/getting-started' } }],
            },
            {
              label: 'Tutorials',
              translations: { ja: 'チュートリアル' },
              collapsed: true,
              items: [
                {
                  slug: 'docs/tutorial',
                  label: 'A sales dashboard',
                  translations: { ja: '売上ダッシュボード' },
                },
                {
                  slug: 'docs/tutorial-native',
                  label: 'The dashboard on iOS and Android',
                  translations: { ja: 'iOS・Android 版のダッシュボード' },
                },
              ],
            },
          ],
        },
        {
          label: 'Components',
          translations: { ja: 'コンポーネント' },
          items: [
            { slug: 'docs/components', label: 'Overview', translations: { ja: '概要' } },
            ...COMPONENT_GROUPS.map((group) => ({
              label: group,
              translations: { ja: groupLabelsJa[group] },
              collapsed: true,
              items: pagesInGroup(group).map(({ slug }) => ({ slug: `docs/components/${slug}` })),
            })),
          ],
        },
        {
          label: 'Graphics & Embedded Content',
          translations: { ja: 'グラフィックと埋め込み' },
          collapsed: true,
          items: [
            { slug: 'docs/graphics-and-media', label: 'Overview', translations: { ja: '概要' } },
            {
              label: 'Charts',
              translations: { ja: 'グラフ' },
              collapsed: true,
              items: [
                {
                  slug: 'docs/graphics-and-media/charts',
                  label: 'Overview',
                  translations: { ja: '概要' },
                },
                {
                  slug: 'docs/graphics-and-media/charts/trends',
                  label: 'Comparisons and trends',
                  translations: { ja: '比較と推移' },
                },
                {
                  slug: 'docs/graphics-and-media/charts/distributions',
                  label: 'Scatter and heatmaps',
                  translations: { ja: '散布図とヒートマップ' },
                },
                {
                  slug: 'docs/graphics-and-media/charts/composition',
                  label: 'Parts, stages, and flows',
                  translations: { ja: '構成比・段階・流れ' },
                },
                {
                  slug: 'docs/graphics-and-media/charts/customize',
                  label: 'Theme, sync, and range',
                  translations: { ja: 'テーマ・同期・範囲' },
                },
              ],
            },
            { slug: 'docs/graphics-and-media/maps', label: 'Maps', translations: { ja: '地図' } },
            {
              slug: 'docs/graphics-and-media/commit-graph',
              label: 'Commit graph',
              translations: { ja: 'コミットグラフ' },
            },
            {
              label: 'WebView',
              collapsed: true,
              items: [
                {
                  slug: 'docs/graphics-and-media/webview',
                  label: 'Overview',
                  translations: { ja: '概要' },
                },
                {
                  slug: 'docs/graphics-and-media/webview/messaging',
                  label: 'Messaging',
                  translations: { ja: 'メッセージのやり取り' },
                },
              ],
            },
            {
              label: 'SVG',
              collapsed: true,
              items: [
                {
                  slug: 'docs/graphics-and-media/svg',
                  label: 'Overview',
                  translations: { ja: '概要' },
                },
                {
                  slug: 'docs/graphics-and-media/svg/filters',
                  label: 'Filters',
                  translations: { ja: 'フィルター' },
                },
              ],
            },
            {
              label: '2D Canvas',
              translations: { ja: '2D キャンバス' },
              collapsed: true,
              items: [
                {
                  slug: 'docs/graphics-and-media/canvas',
                  label: 'Overview',
                  translations: { ja: '概要' },
                },
                {
                  slug: 'docs/graphics-and-media/canvas/paint',
                  label: 'Paint and className',
                  translations: { ja: '描画と className' },
                },
              ],
            },
            {
              label: 'Three.js & 3D',
              translations: { ja: 'Three.js と 3D' },
              collapsed: true,
              items: [
                {
                  slug: 'docs/graphics-and-media/three',
                  label: 'Overview',
                  translations: { ja: '概要' },
                },
                {
                  slug: 'docs/graphics-and-media/three/frame-updates',
                  label: 'Frame updates',
                  translations: { ja: 'フレームの更新' },
                },
              ],
            },
            {
              label: 'Video & Audio',
              translations: { ja: '動画と音声' },
              collapsed: true,
              items: [
                {
                  slug: 'docs/graphics-and-media/media',
                  label: 'Overview',
                  translations: { ja: '概要' },
                },
                {
                  slug: 'docs/graphics-and-media/media/playback',
                  label: 'Playback demo',
                  translations: { ja: '再生デモ' },
                },
                {
                  slug: 'docs/graphics-and-media/media/bundled-assets',
                  label: 'Bundled assets',
                  translations: { ja: 'アセットの同梱' },
                },
              ],
            },
          ],
        },
        {
          label: 'Guides',
          translations: { ja: 'ガイド' },
          collapsed: true,
          items: [
            {
              label: 'Styling & layout',
              translations: { ja: 'スタイルとレイアウト' },
              items: [
                { slug: 'docs/guides/styles' },
                { slug: 'docs/guides/tailwind' },
                { slug: 'docs/guides/theming' },
                { slug: 'docs/guides/theme-gallery' },
                { slug: 'docs/guides/stylex' },
                { slug: 'docs/guides/layout' },
                { slug: 'docs/guides/native-text' },
              ],
            },
            {
              label: 'Forms & UI patterns',
              translations: { ja: 'フォームと UI パターン' },
              items: [
                { slug: 'docs/guides/forms' },
                { slug: 'docs/guides/keyboard' },
                { slug: 'docs/guides/reorderable-lists' },
                { slug: 'docs/guides/error-boundaries' },
              ],
            },
            {
              label: 'Accessibility, tooling & platforms',
              translations: { ja: 'アクセシビリティと開発ツール' },
              items: [
                { slug: 'docs/guides/accessibility' },
                { slug: 'docs/guides/diagnostics' },
                { slug: 'docs/guides/testing' },
                { slug: 'docs/guides/platforms' },
              ],
            },
          ],
        },
        {
          label: 'Agents & other renderers',
          translations: { ja: 'エージェントとレンダラー' },
          collapsed: true,
          items: [{ autogenerate: { directory: 'docs/renderers' } }],
        },
        {
          label: 'Migration & Case Studies',
          translations: { ja: '移行と事例' },
          collapsed: true,
          items: [{ autogenerate: { directory: 'docs/migration' } }],
        },
        {
          label: 'Reference',
          translations: { ja: 'リファレンス' },
          collapsed: true,
          items: [
            { autogenerate: { directory: 'docs/reference' } },
            {
              label: 'Troubleshooting',
              translations: { ja: 'トラブルシューティング' },
              slug: 'docs/troubleshooting',
            },
            {
              label: 'What Hozo does not do yet',
              translations: { ja: '現時点での制約' },
              slug: 'docs/status',
            },
          ],
        },
        {
          label: 'Concepts',
          translations: { ja: '基本概念' },
          collapsed: true,
          items: [{ autogenerate: { directory: 'docs/concepts' } }],
        },
        // The rest of the site, so /docs is not a dead end: the landing's
        // own header is not on these pages.
        {
          label: 'Explore',
          translations: { ja: '関連ページ' },
          items: [
            { label: 'Home', translations: { ja: 'ホーム' }, link: '/' },
            { label: 'REPL', link: '/repl/' },
            { label: 'Storybook', link: '/storybook/' },
            {
              label: 'Conformance Matrix',
              translations: { ja: '適合状況一覧' },
              link: '/conformance/',
            },
          ],
        },
      ],
    }),
    react(),
    mdx(),
    // Run after Starlight writes the index. Pages publishes dist, while the
    // browser tests search a separate build in dist-check.
    {
      name: 'hozo:check-pagefind',
      hooks: { 'astro:build:done': ({ dir }) => checkPagefind(new URL('pagefind/', dir)) },
    },
  ],
  vite: {
    // Hozo first, for the reason `examples/login-demo` gives: it has to see
    // the source as written, before any JSX transform.
    // Landing already imports Tailwind v4 in global.css, which ships its own
    // preflight, so Hozo's would be a second copy of it.
    plugins: [hozo({ preflight: false, css: 'src/styles/hozo-theme.css' }), tailwindcss()],
    // /tailwind/ compiles its sample at build time. Bundled, the compiler
    // looks for its native addon beside the bundle instead of its package.
    environments: { prerender: { resolve: { external: ['@hozo/compiler'] } } },
  },
})
