import type { Locale } from '../lib/locale.ts'

const en = {
  label: "How Hozo's packages depend on each other",
  ui: 'Looks: classes over the layers below. Shipped as source, compiled by your build.',
  core: 'Re-exports, for zero-setup authoring. Owns no implementation.',
  primitives: 'Primitives (compiled)',
  lowering: 'Lowered by the compiler;',
  reference: 'listed in docs/primitives.md',
  patterns: 'Patterns (runtime)',
  host: 'Write host elements directly',
  compiled: 'What compiled output calls at',
  runtime: 'runtime: environment, animation',
  hooks: 'and class hooks',
  behaviors: 'Accessibility and internationalisation as first-class behaviours:',
  dependencies: 'usePresence · HozoI18nProvider. Depends on nothing.',
}
const ja: typeof en = {
  label: 'Hozo のパッケージ間の依存関係',
  ui: '下位層にクラスを指定して外観を定義。ソースで配布し、アプリのビルド時にコンパイル。',
  core: '設定なしで使えるように各機能を再エクスポート。独自の実装は持たない。',
  primitives: 'プリミティブ（コンパイル時）',
  lowering: 'コンパイラが変換する要素。',
  reference: '一覧は docs/primitives.md を参照。',
  patterns: 'パターン（実行時）',
  host: 'ホスト要素を直接記述',
  compiled: 'コンパイル後のコードが',
  runtime: '実行時に呼び出す環境、',
  hooks: 'アニメーション、クラス用のフック',
  behaviors: 'アクセシビリティと国際化の基本機能を提供。',
  dependencies: 'usePresence · HozoI18nProvider。ほかの層への依存なし。',
}

export const packageStackDiagram = { en, ja } satisfies Record<Locale, typeof en>
