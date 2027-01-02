---
title: "移行監査（hozo dry-fit）"
description: "React Native アプリを読み取り専用で解析し、基準との比較、CI の失敗条件、インポートの自動変更を設定します。"
sidebar:
  order: 2
---

[`@hozo/cli`](https://www.npmjs.com/package/@hozo/cli) の `hozo dry-fit` は既存の React Native コードに Hozo の Web と Native のコンパイラ変換を適用して解析します。対象プロジェクトへのインストールやコードの実行は行いません。

```sh
npx @hozo/cli dry-fit .
npx @hozo/cli dry-fit --root ../my-react-native-app --output hozo-audit.md
npx @hozo/cli dry-fit . --format json --output hozo-audit.json
npx @hozo/cli dry-fit . --compare previous-audit.json --fail-on new-errors
npx @hozo/cli dry-fit . --fix            # print import moves as a unified diff
npx @hozo/cli dry-fit . --fix --write    # apply import moves to tracked files
```

対話端末では Markdown レポートの冒頭の **Next steps** に、解析失敗、Web で未変換の React Native JSX、コンパイラエラー、`@hozo/rn-compat` の不足、残る `react-native` API、診断コード別の警告、任意の `--fix` によるインポート変更を優先順に表示します。標準出力をパイプに渡す場合と出力先が `.json` の場合は、スキーマ v3 の完全な JSON が出力されます。

## 監査の対象

選択範囲の `.tsx`、`.jsx`、`.ts`、`.js`、`.mts`、`.mjs` について、`.web`、`.ios`、`.android`、`.native` の接尾辞を考慮しながら以下を記録します。

1. **拡張子に応じた解析と変換。** `.tsx` は TSX、`.ts` と `.mts` は JSX なしの TypeScript、`.js`、`.jsx`、`.mjs` は JSX 付き JavaScript です。構文エラーは文法を緩めて再試行せず `SOURCE_SYNTAX_ERROR` として報告します。
2. **React Native の使用状況（`reactNativeUsage`）。** `react-native` の全 ESM インポートを追跡し、ローカルの別名や内側のスコープでの同名定義を解決します。型のみのインポート、未使用のバインディング、JSX タグ、静的・動的なメンバー参照を区別します。
3. **Web のインポート変更履歴（`reactNativeImportDecisions`）。** 各インポート指定に対する実際の判断（`moved-to-hozo-core`、`moved-to-rn-compat`、`retained-react-native`、`type-only`）を記録します。
4. **Web の JSX タグ変換履歴（`reactNativeReferenceDecisions`）。** 各タグが意味に合う HTML や Hozo のヘルパーに変換されたか、未変換（`UNLOWERED_REACT_NATIVE_JSX`）かを記録します。
5. **JSX 以外の実行時の値とメンバー仕様（`reactNativeValueDecisions`）。** `Platform.OS`、`StyleSheet.create`、`Dimensions.get`、`Keyboard.dismiss` などを変換前後で追跡し、静的なメンバー参照と確認済みの仕様を関連付けます（`reviewedAdapterReferences`、`retainedGuidanceReferences`、`unreviewedMemberReferences`）。
6. **テーマ、StyleX グラフ、フォント登録情報。** 起点とインポート先の Tailwind CSS を構造的に解決し（`--css`、`--preflight`）、`tsconfig.json` の静的な `paths` で Web、iOS、Android 別にファイル間の StyleX グラフを作ります。任意でリテラルのフォント宣言を `--font-availability <file.json>` と照合できます（[`@hozo/typography/fonts`](../../reference/typography-and-fonts/) の `createFontAvailability()`）。

## `--fix` でソースのインポート元を変更する

Web ビルドを `react-native-web` から移行するとき、対応する JSX 以外の API（`Platform`、`Dimensions`、`Keyboard`、`StyleSheet`、`PanResponder`、`AccessibilityInfo`、`useColorScheme`、`useWindowDimensions`）のインポート元を `react-native` から [`@hozo/rn-compat`](../../reference/rn-compat/) に変更します。

`npx @hozo/cli dry-fit . --fix` はコンパイラの書き換え処理を使い、前後の行を含まない統合差分（`git apply --unidiff-zero`）を表示します。`--write` を追加すると次の条件でソースに適用します。

- **既定はプレビューです。** `--fix --write` を指定しない限り作業ツリーのファイルを変更しません。
- **対象は `react-native` から `@hozo/rn-compat` へのインポート変更だけです。** Native 専用ファイル（`.native.*`、`.ios.*`、`.android.*`）、コンポーネント、`package.json`、ロックファイルには触れません。共有ソースの `Pressable` や `TextInput` は Native の挙動を保つため残します。
- **Git の状態を確認します。** 未コミットの変更があるファイルや未追跡ファイルは、その実行で明示的に `--force` を指定しない限り `--write` の対象にできません。

## 基準との比較（`--compare`）と CI の失敗条件（`--fail-on`）

`main` の JSON レポートを保存し、プルリクエストで `--compare baseline.json` に渡します。

```sh
npx @hozo/cli dry-fit . --compare baseline.json --fail-on new-errors --output audit-diff.md
```

- **行の移動に対応します。** 相対ファイル名、バックエンド、診断コード、コンパイラが示す対象で照合し、編集で行番号だけが変わった場合は `added` ではなく `continued` として数えます。
- **比較可能かを確認します。** リポジトリの識別情報、ソースの選択範囲、実際のリセット・テーマ・別名設定、コンテキスト入力のハッシュが一致する場合だけ `comparable` になります。入力の変更や解析失敗があれば `partial` または `non-comparable` になり、`--fail-on new-errors` は誤って 0 件と判定せず処理を止めます。

| `--fail-on` | 終了コード |
| --- | --- |
| `none`（既定） | 情報の表示のみ。解析自体の失敗（`ANALYSIS_FAILED`）を除き `0` で終了します。 |
| `error` | Source、Web、Native のいずれかで現在の指摘に `error` があれば `1` で終了します。警告だけなら通過します。 |
| `new-errors` | `--compare` と `comparable` な基準が必要です。新たな `error` の追加または既存の警告から `error` への格上げで `1` になります。 |

未知のオプション、対象ディレクトリの不在、基準ファイルを読めないなどで監査を実行できなかった場合、終了コードは `2` です。標準エラーの行末に `[unknown-option]` などの文字列コードが付きます。
