import type { Locale } from '../lib/locale.ts'

const en = {
  label:
    'Hozo compiler passes shared style and semantic information to Web and Native backends and reports diagnostics separately',
  source: 'Application source',
  sourceDetail: 'Components · styles · theme',
  compiler: 'Hozo Compiler',
  compilerDetail: 'Reads source and context',
  diagnostics: 'Diagnostics',
  shared: 'Shared information',
  sharedDetail: 'Styles and semantics',
  web: 'Web backend',
  html: 'semantic HTML',
  native: 'Native backend',
}
const ja: typeof en = {
  label: 'Hozo コンパイラはスタイルと意味情報を Web と Native の両方に渡し、診断結果を別途返します',
  source: 'アプリのソース',
  sourceDetail: 'コンポーネント・スタイル・テーマ',
  compiler: 'Hozo コンパイラ',
  compilerDetail: 'ソースとコンテキストを読み取る',
  diagnostics: '診断結果',
  shared: '共通の情報',
  sharedDetail: 'スタイルと意味情報',
  web: 'Web 向けの出力',
  html: '意味に沿った HTML',
  native: 'Native 向けの出力',
}

export const architectureDiagram = { en, ja } satisfies Record<Locale, typeof en>
