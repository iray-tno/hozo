import type { Locale } from '../lib/locale.ts'

const en = {
  why: 'Why Hozo',
  title: 'Keep the source. Lose the runtime.',
  description:
    'React Native on the Web usually means React Native for Web: a runtime that turns components and styles into DOM in the browser, on every render. Hozo does that work at build time wherever the source says enough, and leaves a runtime only where it does not.',
  existing: 'Existing Source First',
  imports: 'Write standard components imported from',
  or: ' or',
  adopt:
    '. No proprietary DSL, no framework rewrites. Adopt it file by file, and run the migration audit first to see what changes before anything does.',
  add: 'Add it to your bundler →',
  accessible: 'First-Class Accessibility',
  aria: 'ARIA is not an afterthought or runtime patch. Hozo checks roles and their required attributes against the WAI-ARIA data in',
  diagnostics: ' on every build, and names the file and line of each problem it finds.',
  checks: 'Build-time ARIA checks + semantic elements from semantic primitives',
  learn: 'How accessibility is checked →',
  static: 'Zero-Runtime Static Paths',
  classes:
    'Class names the build can read compile to CSS classes on the Web and precomputed StyleSheets on Native, with no style work left at runtime. A conditional class compiles each branch, so only the condition is left to run.',
  paths: 'Static (0 JS) → Structural (Boolean fold) → Dynamic fallback',
  styles: 'How styles compile →',
}
const ja: typeof en = {
  why: 'Hozo を選ぶ理由',
  title: '今のコードを活かして、実行時の処理を減らす',
  description:
    'React Native for Web は、描画のたびにブラウザでコンポーネントとスタイルを DOM に変換します。Hozo はソースから判断できる処理をビルド時に済ませ、残りだけを実行時に処理します。',
  existing: '既存のコードから始める',
  imports: 'コンポーネントの読み込み元は',
  or: 'または',
  adopt:
    'です。専用の構文を覚えたり、アプリ全体を書き直したりする必要はありません。移行前に変更点を確認し、ファイル単位で導入できます。',
  add: 'バンドラーに追加する →',
  accessible: 'アクセシビリティを標準に',
  aria: 'Hozo はビルドのたびに、各要素のロールと必須属性を',
  diagnostics: 'の WAI-ARIA データと照合し、問題のあるファイル名と行番号を示します。',
  checks: 'ARIA の検証と、役割に合った HTML 要素への変換',
  learn: 'アクセシビリティの検証方法 →',
  static: '静的なスタイルはビルド時に確定',
  classes:
    'クラス名を事前に読み取れる場合は Web の CSS クラスやネイティブの StyleSheet に変換します。条件付きのクラスも分岐ごとに変換し、実行時には条件の判定だけを残します。',
  paths: '静的（JS なし）→ 条件の簡約 → 動的な処理',
  styles: 'スタイルのコンパイル方法 →',
}

export const philosophy = { en, ja } satisfies Record<Locale, typeof en>
