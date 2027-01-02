---
title: "NitroUI (@hozo/nitro-ui)"
description: "Hozo のコンポーネントを NitroUI のホストビューに変換する実験的なプラグインです。"
sidebar:
  order: 3
  badge:
    text: Experimental
    variant: caution
---

`@hozo/nitro-ui` はビルド時に Hozo コンポーネントを [NitroUI](https://github.com/margelo/nitro-ui) のホストビューに変換します。主な処理は次の 3 つです。

- `@hozo/core` プリミティブの Tailwind クラスを NitroUI の `layout`、`style`、`Text` のプロパティに変換します。
- `dark:` とセーフエリアの値を `useColorScheme()` と `useSafeAreaInsets()` に変換します。
- `onPress` を `TapGestureRecognizer` に変換します。

> **スクリーンリーダーではまだ利用できません。** `nitro-ui-renderer` 0.4.0 にはアクセシビリティ用のプロパティがなく、このプラグインも出力しません。失われる指定がある要素ごとに警告します。開発元への提案（[margelo/nitro-ui#838](https://github.com/margelo/nitro-ui/issues/838)）を実装したビルドで試すには `accessibility: 'proposed'` で提案中の API を出力できます。利用者向けのアプリには [Metro 連携](../../getting-started/metro/)を使ってください。

```jsonc
// app.json
{
  "bundler": {
    "plugins": [["@hozo/nitro-ui", { "failOnError": false }]]
  }
}
```

```tsx
import { Text, View } from '@hozo/core'

export function Card() {
  return (
    <View className="flex-1 gap-3 rounded-xl bg-white p-4 dark:bg-slate-900">
      <Text className="text-lg font-bold text-slate-900 dark:text-white">Field notes</Text>
    </View>
  )
}
```

## 未対応の機能

- **アクセシビリティ**は前述のとおりです。
- **NitroUI に対応するプロパティがないクラス**には `grid`、片側の罫線、論理方向の余白、`italic`、`underline`、`hover:` などがあります。ビルド時にファイルと行を示して警告し、出力から除外します。
- **NitroUI に対応するホストがないプリミティブ**は `Modal`、`Svg`、グラフなどです。元の記述を残して報告します。
- **プロジェクトのテーマ**には未対応で、Tailwind の既定テーマを使います。

`failOnError: true` で最初のエラー時にビルドを停止します。

計測内容と開発元で必要な対応は [NitroUI の試作計測](https://github.com/iray-tno/hozo/blob/main/docs/measurements/nitro-ui-spike.md)と [#2619](https://github.com/iray-tno/hozo/issues/2619) にあります。
