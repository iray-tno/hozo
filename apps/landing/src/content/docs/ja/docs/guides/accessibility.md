---
title: "アクセシビリティ"
description: "ARIA を使った役割の指定、ビルド時の検証、実際のスクリーンリーダーでの読み上げについて説明します。"
sidebar:
  order: 5
---

Hozo では ARIA の用語で要素の役割を指定します。React Native は 0.71 から `role` に対応しているので、`role="switch"` は Web でもネイティブでも同じ意味になります。`accessibilityRole` も引き続き使えます。名前が異なる場合は `header` → `heading`、`search` → `searchbox`、`image` → `img`、`adjustable` → `slider` のように変換されます。

ロールの一覧は、ARIA 仕様を機械で読み取れる形にした [`aria-query`](https://www.npmjs.com/package/aria-query) から生成します。`eslint-plugin-jsx-a11y` や Testing Library と同じデータを使い、手作業による更新漏れを防ぎます。この情報をもとに、コンパイラは次のように問題を区別して報告します。

- `role="widget"` などは抽象ロールとして報告します。
- ロールの意味を伝えるために必須の状態やプロパティが欠けていれば、不完全なパターンとして報告します。
- Web に対応するロールがない場合も、そのことを報告します。

閉じたドロワー、画面外のスライド、寸法を測るための複製などをページに残したまま操作対象から外すには、囲んでいる `View` やコンテナに `inert` を指定します。中の要素は押せなくなり、フォーカスや読み上げの対象からも外れます。`aria-hidden` だけでは Tab キーで中のコントロールに移動できてしまうため、コンパイラが警告します。React Native には `inert` がないため、タッチを無効にして TalkBack と VoiceOver から子要素を隠すプロパティを生成します。ただし物理キーボードでは中のコントロールにフォーカスできます。

カードの列など、フォーカスできる要素が中にない `ScrollView` には名前を付けましょう。キーボードや TalkBack ではスクロール領域自体にフォーカスが移ります。React Native 0.89 では、名前がないと TalkBack は何も読み上げません。

```tsx
<ScrollView horizontal role="region" accessibilityLabel="Sample cards">
```

0.87 では TalkBack が中のテキストを読み上げていました。`role` を指定すると Web でも名前を伝えられます。

`@hozo/behaviors` はフォーカス管理、キーボード操作、フローティング要素の位置調整、複数の要素間でのホバー遅延の共有など、実行時の動作を担う部品を提供します。`@hozo/patterns` はこれらを組み合わせ、Web とネイティブの両方で WAI-ARIA のキーボード操作に対応する、状態を持ったウィジェットを提供します。各例は [Storybook](../../../../storybook/) で確認できます。

CI では Storybook の全ストーリーを `axe-core` で検証し、コントラスト、ARIA の構文や構造、ロールの違反が 0 件であることを確認します。毎週、一部の例を実際のスクリーンリーダーでも検証します。Storybook のパターンには NVDA と VoiceOver、ネイティブのデモアプリには TalkBack を使います。iOS の VoiceOver の検証は自動化していません。完全な適合を確認するには、スクリーンリーダーを使った手動テストも必要です。

AI コーディングエージェントが Hozo を使って作った画面と、React や React Native だけで作った画面の比較は、[AI が作成した画面のアクセシビリティベンチマーク](../../migration/ai-accessibility-benchmark/)を参照してください。

## 途中で言語が変わる場合

言語が変わる部分の `accessibilityLanguage` に言語タグを指定します。

```tsx
<Heading level={2}>
  Kumimono <Text accessibilityLanguage="ja">(組物)</Text>
</Heading>
```

Web ではコンパイルの有無にかかわらず `lang="ja"` が付きます。ブラウザは言語に合ったフォントを選べるようになり、スクリーンリーダーは読み上げ音声を切り替えられます。React Native には `accessibilityLanguage` がそのまま渡ります。このプロパティに対応しているのは iOS のみです。入れ子の `Text` は周囲の段落とまとめて読まれることがあるため、VoiceOver で文全体を聞いて音声が切り替わるか確認してください。

## Windows のコントラストテーマ

Windows には強いコントラストを必要とする人向けのテーマがあります。有効にするとブラウザは背景の塗りを取り除き、利用者が選んだ少数の色で文字や枠線を描きます。背景色だけで表していた状態は見分けられなくなります。

`@hozo/ui` では、このモードでも選択中、オン、無効、フォーカス中といった状態や、バーの進み具合、ボタン・バッジ・ツールチップの輪郭を見分けられます。

自分でクラスを書くときは、このモード専用のスタイルに `web:forced-colors:` を付けます。テーマの色を指定すると背景の塗りが残ります。

```tsx
<View className="h-2 bg-emerald-600 web:forced-colors:bg-[Highlight]" />
```

`Highlight` は選択部分、`HighlightText` はその上の文字、`CanvasText` は通常の文字、`GrayText` は無効な要素の色です。枠線やアウトラインは残るので、状態に応じて線を追加する場合はそのままで構いません。線の色だけを変える場合は別の手掛かりが必要です。

CI では Chrome のエミュレーションでライトとダークの両方を描画し、状態ごとの違いをピクセル単位で比較します。Windows 実機では未検証です。
