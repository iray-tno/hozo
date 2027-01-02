---
title: "パッケージ一覧"
description: "公開されている各パッケージの用途、安定性、ドキュメントを紹介します。"
sidebar:
  order: 0
---

Hozo が公開するパッケージを用途別にまとめました。多くのアプリでは [`@hozo/core`](#ビルドと開発) とビルド連携用のパッケージを 1 つインストールし、必要に応じてほかのパッケージを追加します。プロジェクト全体を Hozo に移行せずに単独で利用できるパッケージも多くあります。詳しくは[パッケージを単独で使う](../../standalone/)と[パッケージの構成](../../concepts/packages/)を参照してください。

すべてのパッケージが同じ `0.x` のバージョン番号を使います。個々の成熟度は**安定性**の列で確認できます。

## 安定性

- **安定版**の破壊的変更はマイナーリリース（例として 0.11 から 0.12）に限ります。変更履歴の該当項目は `**Breaking:**` で始まり、対応方法が記載されます。名前を削除する前には 1 マイナーリリースの非推奨期間を設けます。正しい使い方で依存していたレイアウト、外観、キー操作、アクセシビリティツリーの変更も破壊的変更に含みます。
- **実験段階**ではどのリリースでも変更があり得ます。未対応の機能は各 README に記載されます。
- **内部用**は Hozo のパッケージが使用します。アプリからはインポートしないでください。

どのパッケージでも `generated/*` は内部用です。`Chip` と `HozoChip` のように `Hozo` を外した同名の API がある場合、`Hozo` 付きの名前も内部用です。

安定性の決め方と 1.0 に必要な条件は [RFC 027](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/027-package-stability.md) にまとまっています。

## ビルドと開発

| パッケージ | 用途 | 単独利用 | 安定性 | ドキュメント |
| --- | --- | --- | --- | --- |
| `@hozo/core` | プリミティブ、意味構造、文字組み、パターンをまとめて再エクスポートするアプリ用の窓口 | プラグイン併用 | 安定版 | [はじめに](../../getting-started/) |
| `@hozo/vite` | Web 向け Vite プラグインとしてコンパイラを利用 | ビルドプラグイン | 安定版 | [Vite](../../getting-started/vite/) |
| `@hozo/next` | Next.js で Web 向けコンパイラを利用 | ビルドプラグイン | 安定版 | [Next.js](../../getting-started/next/) |
| `@hozo/metro` | Metro でコンパイラを利用（React Native、Expo） | ビルドプラグイン | 安定版 | [Metro](../../getting-started/metro/) |
| `@hozo/storybook` | 設定不要の Storybook プリセット | ビルドプラグイン | 安定版 | [Storybook](../../getting-started/storybook/) |
| `@hozo/tailwind` | 両環境向けにコンパイルする Tailwind クラス | プラグイン併用 | 安定版 | [Tailwind CSS](../../guides/tailwind/) |
| `@hozo/compiler` | ビルド連携から呼び出す Rust コンパイラ | 内部用 | 内部用 | [アーキテクチャ](../../concepts/architecture/) |
| `@hozo/engine` | 実行時にしか分からない処理のためにコンパイル結果が呼び出すランタイム | 内部用 | 内部用 | [パッケージの構成](../../concepts/packages/) |
| `@hozo/cli` | `hozo` コマンド（`init`、`add`、`dry-fit`、`show`、`explain`、`spec`、`widget`、`mcp`） | 可（CLI） | 安定版 | [診断、CLI、MCP](../../guides/diagnostics/) |
| `create-hozo` | `npm create hozo@latest` で新しいアプリのひな形を作成 | 可（CLI） | 実験段階 | [はじめに](../../getting-started/) |

## コンポーネント

| パッケージ | 用途 | 単独利用 | 安定性 | ドキュメント |
| --- | --- | --- | --- | --- |
| `@hozo/primitives` | コンパイラが変換する `View`、`Text`、`Button`、`Image` など | プラグイン併用 | 安定版 | [プリミティブ](../primitives/) |
| `@hozo/semantics` | ランドマークと文書構造 | プラグイン併用 | 安定版 | [プリミティブ](../primitives/) |
| `@hozo/typography` | 文字の書式、日中韓のルビ、フォント素材 | プラグイン併用 | 安定版 | [文字組みとフォント](../typography-and-fonts/) |
| `@hozo/behaviors` | フォーカス範囲と移動、ライブリージョン、ポータル、閉じる操作、配置、国際化 | 可 | 安定版 | [操作と国際化](../behaviors/) |
| `@hozo/patterns` | タブ、メニュー、コンボボックス、ツリーなどのスタイルなしのウィジェット | プラグイン併用 | 安定版 | [パターンとフォーム](../patterns-and-form/) |
| `@hozo/form` | フォーム、入力検証、日付選択 | プラグイン併用 | 安定版 | [パターンとフォーム](../patterns-and-form/) |
| `@hozo/ui` | ソースで配布し、アプリのテーマでコンパイルするスタイル付き UI ライブラリ | プラグイン併用 | 安定版 | [コンポーネント](../../components/) |
| `@hozo/navigation` | ルーターに依存しないリンクとディープリンク | プラグイン併用（`.well-known` CLI は単独可） | 安定版 | [ナビゲーションとディープリンク](../navigation/) |
| `@hozo/native` | TalkBack のフォーカス復帰など React Native が公開しない機能を補うモジュール | 可 | 安定版 | [Native のフォーカス管理](../native/) |

## グラフィックと埋め込み

このグループのパッケージはすべて Hozo コンパイラなしで動作します。Hozo のビルドプラグインを追加すると任意の最適化が有効になります。詳しくは[パッケージを単独で使う](../../standalone/)を参照してください。

| パッケージ | 用途 | 単独利用 | 安定性 | ドキュメント |
| --- | --- | --- | --- | --- |
| `@hozo/charts` | 要約とデータ表を備えたアクセシブルなグラフ | 可 | 安定版 | [グラフ](../../graphics-and-media/charts/) |
| `@hozo/svg` | Web と `react-native-svg` での SVG 描画 | 可 | 安定版 | [SVG](../../graphics-and-media/svg/) |
| `@hozo/canvas` | Canvas 2D と Skia で描画する 2D シーン | 可 | 安定版 | [2D キャンバス](../../graphics-and-media/canvas/) |
| `@hozo/three` | 投影または GPU で描画する Three.js シーン | 可 | 安定版（例外は `@hozo/three/r3f-native`） | [Three.js と 3D](../../graphics-and-media/three/) |
| `@hozo/media` | 共通の操作部を持つ動画と音声 | 可 | 安定版 | [動画と音声](../../graphics-and-media/media/) |
| `@hozo/webview` | Web の iframe と Native の `react-native-webview` | 可 | 安定版 | [WebView](../../graphics-and-media/webview/) |
| `@hozo/maps` | 読み上げでたどれる一覧付きの MapLibre 地図。Android エミュレーターと iOS シミュレーターで動作確認済み。実機は未検証 | 可 | 実験段階 | [地図](../../graphics-and-media/maps/) |
| `@hozo/commit-graph` | 分岐とマージの線を添えたコミット履歴。実機は未検証 | 可 | 実験段階 | [コミットグラフ](../../graphics-and-media/commit-graph/) |

## エージェントとその他のレンダラー

| パッケージ | 用途 | 単独利用 | 安定性 | ドキュメント |
| --- | --- | --- | --- | --- |
| `@hozo/a2ui` | エージェントの A2UI メッセージを `@hozo/ui` で表示 | コアと `/schemas` は可、`/catalog` はプラグイン併用 | 安定版（例外は `@hozo/a2ui/basic`） | [エージェント駆動 UI](../../renderers/a2ui/) |
| `@hozo/nitro-ui` | NitroUI のホストビューに変換。アクセシビリティ用のプロパティは未出力 | ビルドプラグイン | 実験段階 | [NitroUI](../../renderers/nitro-ui/) |

## React Native アプリの移行

| パッケージ | 用途 | 単独利用 | 安定性 | ドキュメント |
| --- | --- | --- | --- | --- |
| `@hozo/rn-compat` | 段階的な移行のための React Native API | プラグイン併用 | 安定版 | [React Native 互換機能](../rn-compat/) |

各パッケージの API 一覧は npm または [`packages/`](https://github.com/iray-tno/hozo/tree/main/packages) の README に掲載されています。
