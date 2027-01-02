import type { Locale } from '../lib/locale.ts'

const en = {
  showcase: 'Showcase',
  title: 'Try Hozo',
  description:
    'Explore the components, SVG effects and 3D scenes in the browser or the native showcase, or edit a working app online.',
  catalogue: 'Open the component catalogue. No install needed.',
  open: 'Open Web Storybook',
  dashboard: 'A sales dashboard with charts and forms, to edit in the browser. No install needed.',
  edit: 'Open the dashboard',
  apk: 'Standalone APK for an Android phone. No Metro server or Expo Go needed.',
  download: 'Download Android APK',
  releases: 'Check native releases',
  ios: 'iOS Simulator',
  mac: 'For a Mac with Xcode. Simulator app only—not an iPhone app or TestFlight build.',
  simulator: 'Download Simulator app',
  build: 'Build the native showcase',
  notes: 'release notes & checksums',
  instructions: 'Installation instructions',
  pending:
    'Native downloads appear here when a release includes both apps and installation instructions.',
  start: 'Use Hozo in your project',
}
const ja: typeof en = {
  showcase: 'デモ',
  title: 'Hozo を試す',
  description:
    'ブラウザやネイティブアプリで UI、SVG エフェクト、3D シーンを試せます。オンラインでアプリを編集することもできます。',
  catalogue: 'インストールせずにコンポーネントを一覧できます。',
  open: 'Storybook を開く',
  dashboard: 'グラフやフォームを備えた売上ダッシュボードをブラウザで編集できます。',
  edit: 'ダッシュボードを開く',
  apk: 'Android スマートフォン用の単体 APK です。Metro サーバーや Expo Go は不要です。',
  download: 'Android APK をダウンロード',
  releases: 'ネイティブ版のリリースを確認',
  ios: 'iOS シミュレータ',
  mac: 'Xcode を導入した Mac のシミュレータ専用です。iPhone 実機や TestFlight では動作しません。',
  simulator: 'シミュレータ用アプリをダウンロード',
  build: 'ネイティブ版のデモをビルド',
  notes: 'リリースノートとチェックサム',
  instructions: 'インストール手順',
  pending:
    '両方のアプリとインストール手順が揃ったリリースが公開されると、ここからダウンロードできます。',
  start: 'プロジェクトに Hozo を導入する',
}

export const tryShowcase = { en, ja } satisfies Record<Locale, typeof en>
