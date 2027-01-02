---
title: "既知の制約"
description: "Hozo の導入前に確認したい移行、描画、端末検証、アクセシビリティの制約です。"
---

Hozo を導入する前に何を確認するかの判断に使ってください。個別の API やスタイル機能の実測範囲は[適合状況の一覧](../../../conformance/)を参照してください。

## 既存アプリの移行

Hozo が React Native アプリ全体を書き換えることはありません。[移行監査](../migration/migration-audit/)で必要な作業を特定できます。`npx @hozo/cli dry-fit . --fix` は `Platform` や `Keyboard` のインポート元を `@hozo/rn-compat` に変えるなど、対応する変更を差分として表示します。`--write` を加えない限りファイルは変更しません。対象外のコンポーネントと依存関係は別途確認が必要です。

## スタイルとレイアウト

Web と Native ではレイアウトと描画のエンジンが異なります。Native の Grid 対応は一部に限られ、Tailwind のユーティリティやバリアントすべてが Native のスタイルになるわけではありません。Web 固有の効果を前提にする前に [Tailwind ガイド](../guides/tailwind/)と適合状況を確認してください。適合状況は[リポジトリに保存した検証結果](https://github.com/iray-tno/hozo/blob/main/packages/tailwind-conformance/snapshot.json)に基づくため、ここで件数を別管理していません。

## Native の端末とアクセシビリティの検証範囲

[Native の統合テスト](https://github.com/iray-tno/hozo/blob/main/.github/workflows/native.yml)では Android エミュレーターと iOS シミュレーターを使います。一部の操作には読み上げの自動検証結果もあります（Web の NVDA／VoiceOver、Android の TalkBack）。ビルド、アクセシビリティツリーの確認、実機での発話は別々の検証です。アプリに必要な端末、入力方法、スクリーンリーダーで試してください。特に iOS の VoiceOver の発話はシミュレーターのツリーからは判断できません。

Native の CodeBlock と Splitter は実機で未検証です。タッチやレスポンダーへのイベント配信、読み上げ操作、CodeBlock にアプリが提供するクリップボードも含みます。[#1277](https://github.com/iray-tno/hozo/issues/1277) は検証を延期して閉じたものです。

## Native の長いコードブロック

長い [CodeBlock](../components/code-block/) には `maxHeight` を指定して表示範囲付近だけを描画できるようにします。[Android エミュレーターでの計測](https://github.com/iray-tno/hozo/blob/main/docs/measurements/code-block-android.md)では長いブロックを 60 Hz で更新できるとは確認できませんでした。試した件数とプレーンテキストとの比較は計測結果にあります。初期描画には今もプレーンテキストの数倍の時間がかかります。色付きトークンごとのネイティブビューが原因と判明しましたが、[#1420](https://github.com/iray-tno/hozo/issues/1420) は時間を短縮しないまま終了しました。

## 地図

`@hozo/maps` は Android エミュレーターと iOS シミュレーターで動作確認済みです。スクリーンリーダーの発話は未確認です（[#2637](https://github.com/iray-tno/hozo/issues/2637)）。Android では `Marker.onPress` は動きましたが、内部の `Pressable` はタップを受け取れず、マーカー名を取得できたのは一覧だけでした（[#2636](https://github.com/iray-tno/hozo/issues/2636)）。各 `Marker` にラベルを付け、個別の操作要素は `Popup` に置きます。[地図](../graphics-and-media/maps/)も参照してください。

## NitroUI

NitroUI 自体にアクセシビリティ用のプロパティがまだないため、`@hozo/nitro-ui` でも出力されません（[#2619](https://github.com/iray-tno/hozo/issues/2619)）。この出力はスクリーンリーダーでは利用できません。[NitroUI](../renderers/nitro-ui/) を参照してください。
