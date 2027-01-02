---
title: "エージェントとその他のレンダラー"
description: "エージェントの指示からの描画、OS ウィジェットの生成、NitroUI への変換を紹介します。"
sidebar:
  order: 0
  label: 概要
---

通常のアプリではコンポーネントを書き、[ビルド連携](../../getting-started/)で Web と React Native 向けにコンパイルします。ここでは入力や出力の異なるパッケージを紹介します。

- **[エージェント駆動 UI（A2UI）](./a2ui/)** では AI エージェントが宣言的な A2UI メッセージを送り、`@hozo/a2ui` がコンパイル済みの `@hozo/ui` コンポーネントで Web と React Native に描画します。エージェントは定義済みのカタログから選ぶため CSS や HTML を挿入できません。
- **[ウィジェット（SwiftUI と Jetpack Glance）](./widgets/)** では `hozo widget` と `compiler.compileWidget` が宣言的な Hozo TSX コンポーネントを Apple SwiftUI（WidgetKit、AppIntents、Live Activities）と Android Jetpack Glance 1.1 の独立したソースファイルに変換します。JavaScript ランタイムは不要です。
- **[NitroUI](./nitro-ui/)** は実験段階です。`@hozo/nitro-ui` が同じコンポーネントを NitroUI のホストビューに変換します。アクセシビリティ用のプロパティがまだ出力されないため、利用者向けのアプリには適しません。
