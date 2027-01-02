import type { Locale } from '../lib/locale.ts'

const en = {
  title: 'Components to Start From',
  description:
    'A styled component library written in the same primitives as your code, shipped as source and compiled with it, for the Web and Native.',
  weekly: 'Weekly report',
  subscribe: 'Subscribe',
  preview: 'Preview',
  later: 'Not now',
  panel:
    'This panel is plain HTML and CSS, rendered by Hozo at build time. Each component has a page in the docs with a live preview to press and type into, and the source beside it.',
  all: 'All components and how to install them',
  button: 'Button',
  input: 'Input',
  card: 'Card',
  dialog: 'Dialog',
  email: 'Email',
  emailHint: 'Where the report goes.',
}
const ja: typeof en = {
  title: 'すぐに使えるコンポーネント',
  description:
    'アプリと同じ基本要素で作った、スタイル付きの UI ライブラリです。ソース形式で配布し、アプリと一緒に Web とネイティブ向けにコンパイルします。',
  weekly: '週次レポート',
  subscribe: '登録',
  preview: 'プレビュー',
  later: 'あとで',
  panel:
    'このパネルは Hozo がビルド時に生成した HTML と CSS です。各コンポーネントのドキュメントでは、ソースを見ながら入力やボタン操作を試せます。',
  all: 'コンポーネント一覧と導入方法',
  button: 'ボタン',
  input: '入力欄',
  card: 'カード',
  dialog: 'ダイアログ',
  email: 'メールアドレス',
  emailHint: 'レポートの送信先です。',
}

export const uiShowcase = { en, ja } satisfies Record<Locale, typeof en>
