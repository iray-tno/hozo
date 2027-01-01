---
title: "ビルド、CI、エージェントで診断を活用する"
description: "診断の表示場所、CI でプロジェクト全体を検査する方法、コーディングエージェント向けの MCP サーバーを紹介します。"
sidebar:
  order: 6
---

Hozo はビルドのたびに診断結果を表示します。`@hozo/vite` はファイルごとに警告を出し、`@hozo/metro` はエラーがあると処理を停止します。

`node_modules` 内のファイルに関する警告は省略されます。`@hozo/ui` のようにソースを配布するパッケージからの警告で、アプリ側ではそのファイルを編集できないためです。エラーの場合は依存パッケージ内でもビルドが止まります。Vite のビルドや Metro のバンドルの最後に、省略した警告の件数が 1 行で表示されます。アプリ内でライブラリを開発している場合など、省略された警告も見るには `HOZO_SHOW_DEPENDENCY_WARNINGS=1` を設定します。

ビルド中に各診断コードが初めて出たとき、[診断リファレンス](../../reference/diagnostics/)の該当箇所へのリンクが表示されます。そこには意味と、診断を引き起こすコード例があります。ターミナルでも `npx @hozo/cli explain CODE` で同じ内容を確認できます。

エージェントが作業を繰り返すときや CI で、ビルドせずにプロジェクト全体を検査するには次の監査コマンドを実行します。

```sh
npx @hozo/cli dry-fit . --format json
```

各指摘には `file`、`location.line`、`location.column`、`code`、`severity` と、何を直すべきかを示すメッセージが含まれます。たとえば `role="heading"` に `aria-level` がない場合は `ARIA_INCOMPLETE_PATTERN` が報告されます。

エディターやリンター向けのプラグインはなく、開発予定もありません（#263）。ビルドの実行者に診断が直接届くため、エージェントがビルドする場合もその場で結果を受け取れます。

## コーディングエージェント向けの MCP サーバー

シェルから `hozo` を直接実行できない MCP クライアント向けに、`@hozo/cli` は標準入出力（stdio）経由でも読み取り専用の検査コマンドを提供します。

```json
{
  "mcpServers": {
    "hozo": {
      "command": "npx",
      "args": ["@hozo/cli", "mcp"]
    }
  }
}
```

サーバーは次の 5 つの読み取り専用ツールを公開します。いずれも MCP の `readOnlyHint: true` が付き、テキストと、`--format json` に対応する `structuredContent` の両方を返します。

- `hozo_show` — 1 ファイルをコンパイルし、Web の JSX と CSS、ネイティブの JSX と StyleSheet、診断を確認します（`hozo show <file>`）。
- `hozo_explain` — Hozo の診断コードを調べます（`hozo explain [CODE]`）。
- `hozo_square` — ファイルを変更せずにプロジェクトの設定とコンパイル時の診断を確認します（`hozo square [project]`）。
- `hozo_spec` — `@hozo/ui` や `@hozo/core` のコンポーネント仕様、テーマトークン、型、`@hozo/a2ui` カタログの JSON Schema を調べます（`hozo spec ...`）。
- `hozo_widget` — 宣言的に書いた Hozo の TSX ウィジェットを、単独で使える SwiftUI（WidgetKit、AppIntents、Live Activities）や Android Jetpack Glance 1.1 のソースに変換し、ファイルを書き込まずに診断を確認します（`hozo widget <file>`）。[ウィジェット](../../renderers/widgets/)も参照してください。

ファイルへの書き込み権限をホスト環境で管理できるよう、変更を伴うコマンド（`init`、`add`、`dry-fit --fix`、`widget --out`）はシェルからのみ実行できます。
