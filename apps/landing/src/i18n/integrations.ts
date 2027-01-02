import type { Locale } from '../lib/locale.ts'

const en = {
  ecosystem: 'Ecosystem',
  title: 'Works in the Build You Already Have',
  description: 'Each is one plugin or wrapper in the config you already have.',
  vite: 'Runs before the React plugin and lowers JSX to semantic DOM and compiled CSS.',
  next: 'One wrapper around your Next config, on Turbopack or webpack.',
  astro: 'Static components ship no JavaScript; islands hydrate as usual.',
  metro: 'Precomputed StyleSheets for iOS and Android from the same source.',
  storybook: 'An addon for the Storybook you already run.',
  tanstack: 'Full-stack SSR with TanStack Start and Nitro.',
  guide: (name: string) => `${name} setup guide →`,
}
const ja: typeof en = {
  ecosystem: '連携',
  title: '今のビルド環境に組み込む',
  description: '設定にプラグインかラッパーをひとつ追加するだけです。',
  vite: 'React プラグインの前に JSX を処理し、意味のある DOM と CSS に変換します。',
  next: 'Next.js の設定をラップします。Turbopack と webpack に対応しています。',
  astro: '静的コンポーネントは JavaScript を配信せず、アイランドは通常どおり動作します。',
  metro: '同じソースから iOS と Android の StyleSheet を事前に生成します。',
  storybook: 'お使いの Storybook にアドオンを追加します。',
  tanstack: 'TanStack Start と Nitro でサーバーサイドレンダリングを行います。',
  guide: (name: string) => `${name} の設定方法 →`,
}

export const integrations = { en, ja } satisfies Record<Locale, typeof en>
