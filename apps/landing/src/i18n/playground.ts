import type { Locale } from '../lib/locale.ts'
export type PresetId =
  | 'approval'
  | 'form'
  | 'rich-controls'
  | 'status-table'
  | 'streaming'
  | 'markdown'
  | 'charts'
  | 'security'
const japanesePresets: Record<PresetId, { label: string; summary: string }> = {
  approval: {
    label: '承認フロー',
    summary:
      'Basic のレイアウトやボタンと Hozo の Alert や Badge を組み合わせ、リストのテンプレート、updateDataModel による即時更新、sendDataModel によるデータ送信を試せます。',
  },
  form: {
    label: 'フォームと検証',
    summary:
      'メールアドレスや文字数の検証、Switch と ChoicePicker の値の更新を、サーバーと通信せずに行います。',
  },
  'rich-controls': {
    label: '入力欄とモーダル',
    summary:
      'Basic の TextField（longText）、ChoicePicker、Slider、DateTimeInput、Modal と Hozo の Select、Accordion を組み合わせます。',
  },
  streaming: {
    label: 'ストリーミング（JSONL / SSE）',
    summary: '行の途中で分割した JSONL または SSE のデータを consumeA2uiStream に順次渡します。',
  },
  markdown: {
    label: 'Markdown とタブ',
    summary:
      'Text で安全に Markdown を表示します。Basic の Icon と Divider、上限を超えた数値を示す Badge、formatString を使った Tabs も確認できます。',
  },
  charts: {
    label: 'グラフ',
    summary:
      'Values で正確な件数を確認できます。グラフ上で矢印キーを押すか、「メッセージ JSON」で /quarters を編集して適用してください。',
  },
  'status-table': {
    label: '進捗と表',
    summary:
      'アクセシビリティに配慮した Table、進捗バー、Spinner、NumberInput を同じデータモデルに結び付けます。',
  },
  security: {
    label: 'セキュリティ境界',
    summary:
      'スキーマは className と style を許可しません。不正なデータを送ると VALIDATION_FAILED が返り、画面は変わりません。',
  },
}

const en = {
  streaming: (format: string) => `Streaming (${format.toUpperCase()})...`,
  streamed: (format: string, count: number) =>
    `Streamed ${count} messages (${format.toUpperCase()})`,
  invalid: 'Invalid JSON',
  presets: 'Presets',
  surface: 'Live A2UI Surface',
  update: 'Simulate agent update',
  replay: 'Replay stream',
  inject: 'Inject rogue className',
  reset: 'Reset',
  events: 'Events',
  schema: 'Catalog Schema',
  clear: 'Clear log',
  editor: 'A2UI messages JSON',
  empty:
    'Interact with the live surface or inject an invalid payload to inspect renderer-to-agent messages.',
  messages: 'Messages JSON',
  messagesStream: 'Wire Stream',
  apply: 'Apply JSON',
  applyStream: 'Apply stream',
  examples: {
    approval: {
      label: 'Approval gate',
      summary:
        'A2UI v1.0 surface combining Basic layout/buttons with Hozo Alert & Badge, template lists, live updateDataModel, and sendDataModel actions.',
    },
    form: {
      label: 'Form + checks',
      summary:
        'Client-side checks (email, length) and Switch/ChoicePicker write locally and validate with zero round-trips.',
    },
    'rich-controls': {
      label: 'Rich controls + Modal',
      summary:
        'Basic controls (TextField longText, ChoicePicker, Slider, DateTimeInput, Modal) alongside Hozo Select and Accordion.',
    },
    streaming: {
      label: 'Streaming (JSONL / SSE)',
      summary:
        'Runs real consumeA2uiStream chunk-by-chunk across mid-line splits in JSONL or SSE wire format.',
    },
    markdown: {
      label: 'Markdown + Tabs',
      summary:
        'Safe Markdown rendering in Text, Basic Icon & Divider alongside numeric overflow Badge and Tabs with formatString.',
    },
    charts: {
      label: 'Charts',
      summary:
        'Switch to Values for exact counts. Use the arrow keys on a chart, or edit /quarters in Messages JSON and apply it.',
    },
    'status-table': {
      label: 'Status + Table',
      summary:
        'Accessible Table, Progress bar, Spinner, and NumberInput spinbutton bound to one surface data model.',
    },
    security: {
      label: 'Security boundary',
      summary:
        'Strict schemas omit className and style: rogue payloads fail with VALIDATION_FAILED without touching the UI.',
    },
  } satisfies Record<PresetId, { label: string; summary: string }>,
}
const ja: typeof en = {
  streaming: (format: string) => `受信中（${format.toUpperCase()}）`,
  streamed: (format: string, count: number) =>
    `${count} 件のメッセージを受信（${format.toUpperCase()}）`,
  invalid: 'JSON が正しくありません',
  presets: 'プリセット',
  surface: 'A2UI プレビュー',
  update: 'エージェントの更新を再現',
  replay: '再生し直す',
  inject: '不正な className を送信',
  reset: 'リセット',
  events: 'イベント',
  schema: 'カタログのスキーマ',
  clear: 'ログを消去',
  editor: 'A2UI メッセージ JSON',
  empty:
    'プレビューを操作するか、不正なデータを送信すると、レンダラーからエージェントへのメッセージを確認できます。',
  messages: 'メッセージ JSON',
  messagesStream: 'ストリームデータ',
  apply: 'JSON を適用',
  applyStream: 'ストリームを適用',
  examples: japanesePresets,
}

export const playground = { en, ja } satisfies Record<Locale, typeof en>
