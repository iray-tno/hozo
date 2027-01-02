import type { Locale } from '../lib/locale.ts'

const en = {
  title: 'Hozo — Universal UI Framework for React Native',
  description:
    'Write React Native. Ship semantic Web and native UI. A Rust-compiled universal UI framework with components, native semantics on every platform, first-class accessibility, and diagnostics and guardrails for humans and AI alike.',
  structuredDescription:
    'A universal UI framework for React Native, compiled by Rust: native semantics on every platform, first-class accessibility, and diagnostics and guardrails for humans and AI agents alike.',
  skip: 'Skip to content',
  install: 'Install Hozo',
  imports: 'React Native imports',
}
const ja: typeof en = {
  title: 'Hozo — React Native のためのユニバーサル UI フレームワーク',
  description:
    'React Native のコードを Web、iOS、Android 向けにコンパイル。Hozo は Rust 製のコンパイラで、各環境に合った UI を生成し、アクセシビリティを検証します。',
  structuredDescription:
    'React Native のコードを Web、iOS、Android 向けにコンパイル。Hozo は Rust 製のコンパイラで、各環境に合った UI を生成し、アクセシビリティを検証します。',
  skip: '本文へ移動',
  install: 'Hozo のインストール',
  imports: 'React Native のインポート',
}

export const home = { en, ja } satisfies Record<Locale, typeof en>
