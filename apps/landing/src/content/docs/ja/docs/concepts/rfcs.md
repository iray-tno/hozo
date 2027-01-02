---
title: "RFC"
description: "Hozo の提案、実装状況、確定した設計判断をテーマ別に探せます。"
sidebar:
  order: 4
---

**なぜこのように動くのか**を知りたいときや、変更案の議論を探すときはここから始めます。現在の使い方は各ガイドやリファレンスを参照してください。

- **RFC** は分野ごとの現状、検証済みの範囲、未対応部分を記した仕様書です。コードとともに更新され、草案、一部実装済み、後続仕様に置き換え済みなどの段階があります。[RFC 索引](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/README.md)で状態と進捗を追う課題を確認できます。
- [**設計判断**](../decisions/)には、個別の判断の根拠、見送った案、再検討の条件を記録します。RFC の一部が設計判断で置き換えられた場合は、その範囲で設計判断に従います。
- [**適合状況の一覧**](../../../../conformance/)は実測した挙動を示します。RFC があったり課題が閉じていたりしても、設計上の全場面を検証済みとは限りません。

## コンパイラとスタイル

- [RFC 007　Tailwind の優先順位](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/007-canonical-tailwind-order.md)と [RFC 010　スタイルの共通情報](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/010-one-styling-fact-model.md)の適用箇所は[アーキテクチャ](../architecture/)を参照してください。
- [RFC 006　Native の文字スタイル継承](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/006-native-text-inheritance.md)は経緯を知るのに役立ちます。既定の動作は[設計判断 013](https://github.com/iray-tno/hozo/blob/main/docs/decisions/013-text-inheritance-compiled-where-visible.md)に更新されています。

## コンポーネント、ナビゲーション、グラフィック

- [実行時の振る舞い（001）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/001-universal-behaviors.md)、[Dialog（002）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/002-universal-dialog.md)、[ナビゲーション（003）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/003-universal-navigation-and-links.md)では環境共通の操作とアクセシビリティの仕様を説明します。
- [3D レンダラー（004）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/004-three-renderer-families.md)、[メディア（005）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/005-universal-media.md)、[グラフ（015）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/015-charts.md)、[地図（022）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/022-maps.md)では共通部分と環境固有の部分を区別します。
- [Splitter（008）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/008-window-splitter.md)、[コードブロック（009）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/009-code-blocks.md)、[Windowed Table（014）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/014-windowed-table.md)、[SortableList（023）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/023-sortable-list.md)では各コンポーネントの記述方法、レイアウト、操作を説明します。

## 開発ツール

- [プロジェクトのひな形（024）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/024-create-hozo.md)は `npm create hozo` と同梱テンプレートを扱います。
- [画面のコピー（026）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/026-hozo-add-screens.md)は `hozo add screen/sign-in`、`hozo add screen/settings`、`hozo add screen/search-list` を扱います。
- [CLI（011）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/011-hozo-cli.md)、[add（012）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/012-hozo-add.md)、[init（013）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/013-hozo-init.md)は Hozo の導入とアプリへのコンポーネント追加を扱います。
- [アプリのアクセシビリティレビュー（025、草案）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/025-app-accessibility-report.md)は静的検査から人による確認へ引き継ぐ方法の提案です。レポートコマンドはまだ使えません。
- [パッケージの安定性（027）](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/027-package-stability.md)は安定版とするパッケージと 1.0 の要件を提案しています。
