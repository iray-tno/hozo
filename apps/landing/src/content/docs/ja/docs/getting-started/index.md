---
title: "はじめに"
description: "Hozo で新しいアプリを作る方法と、既存のプロジェクトに追加する手順を紹介します。"
sidebar:
  order: 0
  label: "開発環境を選ぶ"
---

## 新しいアプリを作る

空のフォルダーで次のコマンドを実行します。

```sh
npm create hozo@latest my-app
```

CI やスクリプト、エージェントから実行するときは、`--template` でテンプレートを指定すると対話入力を省けます。

```sh
npm create hozo@latest my-app -- --template vite
npm create hozo@latest my-mobile-app -- --template expo
```

テンプレートは `vite`、`expo`（iOS、Android、Web）、`next`、`astro`、`tanstack-start`、`dashboard`、`a2ui` から選べます。`--no-install` を付けるとファイルのコピーだけを行い、`--format json` を付けると結果を JSON で出力します。

## 既存のプロジェクトに追加する

まず、今のプロジェクトがビルドできることを確認します。`hozo init` で変更内容を確認してから、`--write` で適用します。

```sh
npx @hozo/cli init           # what it would install, create and edit
npx @hozo/cli init --write   # do it, then check the setup with hozo square
```

必要なパッケージをインストールし、スタイルシートを選択または作成して、設定に Hozo を追加します。認識できない設定ファイルは変更せず、追加する行を表示します。

手動で設定する場合や変更点を確認したい場合は、お使いの環境に合うガイドを選んでください。

| 開発環境 | パッケージ | ガイド |
| --- | --- | --- |
| Vite 8+ | `@hozo/vite` | [Vite](./vite/) |
| Next.js (Turbopack または webpack) | `@hozo/next` | [Next.js](./next/) |
| React Native, Expo | `@hozo/metro` | [Metro](./metro/) |
| Astro | `@hozo/vite` | [Astro](./astro/) |
| Storybook | `@hozo/storybook` | [Storybook](./storybook/) |
| TanStack Start | `@hozo/vite` | [TanStack Start](./tanstack-start/) |

インストールせずに試すには、StackBlitz でテンプレートを開きます。

[Vite](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/vite)、
[Astro](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/astro)、
[Next.js](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/next)、
[TanStack Start](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/tanstack-start)、
[売上ダッシュボード](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/dashboard)、[A2UI を使ったエージェントの UI](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/a2ui)。

売上ダッシュボードには公開パッケージを使ったグラフ、表、フォームが含まれます。iOS、Android、Web に対応する [Expo テンプレート](https://github.com/iray-tno/hozo/tree/main/templates/expo)はローカルで実行してください。

小さなアプリを一から作るなら、[チュートリアル](../tutorial/)に進んでください。

## まず指定したいオプション

どの連携先でも同じオプションが使えます。ほとんどのプロジェクトで必要なのは `css` だけです。デザイントークンを定義した Tailwind のエントリースタイルシートのパスを指定します。

省略すると、Hozo は一般的なファイル名を探し、見つからなければ Tailwind の既定値を使います。トークンを別のファイルに置いた場合は必ずパスを指定してください。異なるパレットでコンパイルしてもエラーは出ず、値がずれたり変数が未解決のまま残ったりします。

## 事前に確認すること

- **Vite は 8 以上が必要です。** 6 と 7 では設定の読み込みに失敗します。エラーには Vite の名前もバージョンも表示されません。
- **Android で React Native 0.87 を使う場合は依存パッケージを 1 つ固定します。** 詳しくは [Metro](./metro/) を参照してください。
- ほかの問題が起きたら、[トラブルシューティング](../troubleshooting/)をご覧ください。
