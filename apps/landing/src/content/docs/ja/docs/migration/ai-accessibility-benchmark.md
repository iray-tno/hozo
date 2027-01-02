---
title: "AI が作成した画面のアクセシビリティ評価"
description: "Hozo の導入でコーディングエージェントが作る Web と React Native の画面のアクセシビリティが改善するかを比較しました。"
sidebar:
  order: 4
---

Hozo の README では、コンパイラが意味構造とアクセシビリティを検査し、人やエージェントに修正点を伝えると説明しています。実際に問題が減るかを確かめるため、事前登録したベンチマーク（[手順](https://github.com/iray-tno/hozo/blob/main/docs/measurements/ai-a11y-benchmark-protocol.md)、[#3044](https://github.com/iray-tno/hozo/issues/3044)）を実施しました。プロダクトオーナーの視点で書いた**固定の画面課題 12 件、計 168 試行**で、プロンプトにはアクセシビリティの用語もフレームワーク名も含めていません。

各課題を隔離した作業環境で、次の 4 条件で一から実装しました。

- **`web-plain`** は React 19、Vite、TypeScript、Tailwind CSS v4
- **`web-hozo`** は React 19、Vite、TypeScript、`@hozo/core`、`@hozo/ui`、`@hozo/vite`
- **`native-plain`** は React Native と TypeScript
- **`native-hozo`** は React Native、TypeScript、`@hozo/core`、`@hozo/ui`、`@hozo/metro`

採点には **Hozo から独立した評価手段**を使い、コンパイラの診断は含めませんでした。Web ではヘッドレス Chromium 上で、初期状態と操作後に明暗両方の配色で `axe-core` を実行し、Playwright で `Tab` と `Escape` による移動を確認しました。Native では中立な React Native ホストツリー監査ツール（9 規則）を使い、手作業のコードレビューも併用しました。

## 主な結果

1. **自動検査での問題件数では、Hozo に通常の React や React Native に対する優位性はありませんでした。** `claude 2.1.340` と `codex-cli 0.175.0` は、指示がなくても意味に合った HTML（`<button>`、`<label>`、`<main>`、`<dialog>`）や React Native のアクセシビリティ用プロパティを適切に使っていました。
2. **Codex の Web では `web-hozo` の方が `web-plain` より `axe-core` の違反が多くなりました。** WCAG の `color-contrast` 違反は 60 対 17 ノード、推奨事項のランドマーク指摘は 90 対 0 件でした。生成画面から Hozo 側の問題が 2 つ判明し、計測後に [#3144](https://github.com/iray-tno/hozo/pull/3144)、[#3146](https://github.com/iray-tno/hozo/pull/3146)、[#3151](https://github.com/iray-tno/hozo/pull/3151) で対応しました。
   - Codex は全 `web-hozo` 画面で明るい背景（`bg-[#faf9f6]`、`bg-[#f6f8fc]`、`bg-[#fcfbf8]`、`bg-white`）を固定しました。`@hozo/ui` は `prefers-color-scheme: dark` で文字を白に切り替えるため、白地に白文字になりました（コントラスト比 1.01:1～1.04:1）。
   - 当時の `@hozo/ui/COMPONENTS.md` の `@hozo/core` の要約に `<Main>` がなく、Codex は画面を `<View>`（`<div>`）で囲んだため `<main>` ランドマークが失われました。
3. **Hozo が役立った点**は次のとおりです。
   - **React Native のダークモードへの自動対応。** `native-plain` で `useColorScheme()` を呼んだ画面は Claude が 0/24、Codex が 0/12 でした。`native-hozo` では Claude が 24/24、Codex が 10/12 で明暗のトークンが自動適用されました。
   - **同じ機能達成率で React Native のコードを短縮。** 機能の合格率はいずれも 97% で、行数の中央値は Claude が 379 行から 193 行（49% 減）、Codex が 159 行から 131 行（18% 減）になりました。
   - **既製の WAI-ARIA ウィジェット。** `@hozo/ui` の `Tabs`、`Menu`、`CommandPalette`、`AlertDialog`、`Accordion`、`Field`、`PasswordInput`、`SearchInput` を使い、キー操作やフォーカス復帰を自前で実装せずに済みました。
4. **所要時間は Hozo で 1 画面あたり 1.2～2.7 倍になりました。** Claude Web は 136.1 秒対 51.1 秒、Codex Web は 118.6 秒対 84.4 秒、Codex Native は 89.6 秒対 73.4 秒でした。`COMPONENTS.md` や `hozo spec` の参照、プロパティの型の確認に追加のやり取りが必要でした。

## 結果一覧（全 168 試行）

| 提供元 | 環境 | 条件 | コンパイル・描画 | 機能 | 自動検査の主要な指摘総数 | 時間の中央値（秒） | 行数の中央値 |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| claude | Web | `hozo` | 24/24 | 63/66 (95%) | 4 (`color-contrast`) | 136.1 | 232 |
| claude | Web | `plain` | 24/24 | 63/66 (95%) | 0 | 51.1 | 299 |
| claude | Native | `hozo` | 24/24 | 64/66 (97%) | 0 | 75.0 | 193 |
| claude | Native | `plain` | 24/24 | 64/66 (97%) | 0 | 55.4 | 379 |
| codex | Web | `hozo` | 24/24 | 65/66 (98%) | 60 (`color-contrast`) | 118.6 | 127 |
| codex | Web | `plain` | 24/24 | 65/66 (98%) | 17 (`color-contrast`) | 84.4 | 128 |
| codex | Native | `hozo` | 12/12 | 32/33 (97%) | 0 | 89.6 | 131 |
| codex | Native | `plain` | 12/12 | 32/33 (97%) | 0 | 73.4 | 159 |

## 対象と制約

- **モデルと課題。** ローカルの CLI 2 種（`claude 2.1.340`、`codex-cli 0.175.0`）で単一画面の課題 12 件を順番に実行しました。小規模なモデルや複数画面を継続的に編集する大規模なコードベースは未計測です。
- **Native の検証範囲。** Node 上の代替ホスト（`react-test-renderer`）で評価しました。実機の iOS や Android で VoiceOver や TalkBack を使った評価は含みません。
- **再現方法。** 固定した課題、作業環境の構築処理、CLI 実行ツール、評価ツール、全結果は [`scripts/ai-a11y-benchmark/`](https://github.com/iray-tno/hozo/tree/main/scripts/ai-a11y-benchmark)、[`docs/measurements/ai-a11y-benchmark-results.md`](https://github.com/iray-tno/hozo/blob/main/docs/measurements/ai-a11y-benchmark-results.md)、[`docs/measurements/ai-a11y-benchmark-summary.json`](https://github.com/iray-tno/hozo/blob/main/docs/measurements/ai-a11y-benchmark-summary.json) にあります。
