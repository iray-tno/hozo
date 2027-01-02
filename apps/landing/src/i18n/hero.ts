import type { Locale } from '../lib/locale.ts'

const en = {
  tagline: 'Universal UI Framework, Rust-Compiled',
  headline: 'Write React Native.',
  outcome: 'Ship Semantic Web & Native UI.',
  summary:
    "React Native and Hozo's own components compile to semantic HTML and CSS on the Web, and to native primitives on iOS and Android.",
  accessibility:
    'Native semantics on every platform. First-class accessibility. Diagnostics and guardrails for humans and AI alike.',
  read: 'Read the docs',
  guides: 'Guides',
  showcase: 'Try the showcase',
  repl: 'Try the REPL',
  setup: 'Set it up for Vite, Next.js, Astro, Metro & more →',
}
const ja: typeof en = {
  tagline: 'Rust でコンパイルするユニバーサル UI フレームワーク',
  headline: 'React Native で書く。',
  outcome: 'Web、iOS、Android へ。',
  summary:
    'React Native と Hozo のコンポーネントを、Web では要素の役割に合った HTML と CSS に、iOS と Android ではネイティブの UI 要素に変換します。',
  accessibility:
    '各環境に合った要素を選び、アクセシビリティをビルド時にチェック。開発者にも AI にも、問題の箇所と直し方を伝えます。',
  read: 'ドキュメントを読む',
  guides: 'ガイド',
  showcase: 'デモを試す',
  repl: 'REPL で試す',
  setup: 'Vite、Next.js、Astro、Metro などの設定方法 →',
}

export const hero = { en, ja } satisfies Record<Locale, typeof en>
