---
title: "プリミティブ"
description: "77 種類のプリミティブの用途と、Web と React Native での変換結果を示します。"
sidebar:
  order: 1
---

Hozo は 77 種類のプリミティブを Web では通常の HTML に、iOS と Android では React Native 標準のコンポーネントに変換します。環境に対応する要素がない場合は Hozo の小さなコンポーネントを使います。

**内容の意味**に合わせて選びます。Web と React Native の列は変換先です。HTML 要素は固有のロールを持ちます。React Native では同等の要素がないため、対応するロールを Hozo が補います。

特記がない限り `@hozo/core` からインポートします。

## コンテナとテキスト

多くの画面の基本となる要素です。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `View` | 子要素を両環境で縦に並べる箱 | `<div>` | `<View>` |
| `Text` | 文中でも単独でも使えるテキスト | `<span>` | `<Text>` |
| `Heading` | 見出し。`level` は 1～6 | `<h2>` | `<Text>`、ロール `header` |
| `Paragraph` | 段落 | `<p>` | `<Text>` |
| `ScrollView` | スクロール領域。既定は縦方向、`horizontal` で横方向 | `<div>` | `<ScrollView>` |
| `Image` | 画像。`alt` で説明を指定 | `<img>` | `<Image>` |
| `Separator` | 内容を区切る線 | `<hr>` | `<View>`、ロール `separator` |

## 操作と入力

押したり入力したりする要素です。表示テキストか `accessibilityLabel` でそれぞれに名前を付けてください。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `Button` | 押すと処理を実行するボタン | `<button>` | `<Pressable>`、ロール `button` |
| `Link` | ページ、画面、他のアプリへのリンク | `<a>` | Hozo のコンポーネント |
| `TextInput` | テキスト入力欄 | `<input>` | `<TextInput>` |
| `Pressable` | 自作コントロール用の押せる領域。`role` を指定し、ボタンには `Button` を使用 | `<div>`、ロール `button` | `<Pressable>`、ロール `button` |
| `Details` | 開閉できるセクション。最初の子は `Summary` | `<details>` | Hozo のコンポーネント |
| `Summary` | `Details` で常に表示され、押すと開く部分 | `<summary>` | Hozo のコンポーネント |
| `Fieldset` | 関連する入力欄のグループ | `<fieldset>` | `<View>`、ロール `group` |
| `Legend` | `Fieldset` の名前 | `<legend>` | `<Text>` |

## ページの構造

意味を持つコンテナです。Web では多くの要素をスクリーンリーダーで一覧表示し、順に移動できます。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `Main` | ページの主な内容。1 ページに 1 つ | `<main>` | `<View>`、ロール `main` |
| `Header` | ロゴ、タイトル、メニューなどページの上部 | `<header>` | `<View>`、ロール `banner` |
| `Footer` | 連絡先や法的情報へのリンクなどページの下部 | `<footer>` | `<View>`、ロール `contentinfo` |
| `Nav` | 移動用リンクのグループ | `<nav>` | `<View>`、ロール `navigation` |
| `Aside` | サイドバーなど本文に付随する内容 | `<aside>` | `<View>`、ロール `complementary` |
| `Search` | 検索欄と操作部 | `<search>` | `<View>` |
| `Section` | 独自の見出しを持つ区画 | `<section>` | `<View>` |
| `Article` | 投稿やコメントなど単独で意味が通る内容 | `<article>` | `<View>`、ロール `article` |
| `Figure` | 画像、グラフ、コード例などとそのキャプション | `<figure>` | `<View>`、ロール `figure` |
| `Figcaption` | `Figure` のキャプション | `<figcaption>` | `<Text>` |
| `Address` | 連絡先 | `<address>` | `<View>` |

## リスト

項目の集まりがリストだと読み上げでも伝わるよう、次の要素を使います。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `List` | 短いリスト。`ordered` で番号付きに変更 | `<ul>` | `<View>`、ロール `list` |
| `ListItem` | `List` の 1 項目 | `<li>` | `<View>`、ロール `listitem` |
| `FlatList` | `data` から作る長いリスト。画面付近の行だけを描画 | Hozo のコンポーネント | Hozo のコンポーネント |
| `RefreshControl` | `ScrollView` や `FlatList` を下に引いて更新する操作 | Hozo のコンポーネント | `<RefreshControl>` |
| `TermList` | 用語と説明、名前と値などのリスト | `<dl>` | `<View>`、ロール `list` |
| `Term` | `TermList` の用語 | `<dt>` | `<Text>` |
| `Description` | `TermList` の説明 | `<dd>` | `<View>` |

## 表

React Native でも列が揃い、セルと一緒に列名が読み上げられます。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `Table` | データ表 | `<table>` | Hozo のコンポーネント |
| `TableCaption` | 表の名前 | `<caption>` | Hozo のコンポーネント |
| `TableHeader` | 列名を示す上部の行 | `<thead>` | Hozo のコンポーネント |
| `TableBody` | データ行 | `<tbody>` | Hozo のコンポーネント |
| `TableFooter` | 合計など下部の行 | `<tfoot>` | Hozo のコンポーネント |
| `TableRow` | 表の 1 行 | `<tr>` | Hozo のコンポーネント |
| `TableHead` | 列名を示すセル | `<th>` | Hozo のコンポーネント |
| `TableCell` | データのセル | `<td>` | Hozo のコンポーネント |

## 文中の語句

意味に合ったものを選び、見た目はクラスで調整します。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `Strong` | 重要なテキスト | `<strong>` | `<Text>` |
| `Emphasis` | 音読時に強調する語句 | `<em>` | `<Text>` |
| `Mark` | 検索結果の一致箇所など注目させる内容 | `<mark>` | `<Text>` |
| `Small` | 細かな注記 | `<small>` | `<Text>` |
| `Underline` | 下線付きの文字 | `<u>` | `<Text>` |
| `Strikethrough` | 旧価格など現在は正しくない内容 | `<s>` | `<Text>` |
| `Sub` | H₂O のような下付き文字 | `<sub>` | `<Text>` |
| `Sup` | x² のような上付き文字 | `<sup>` | `<Text>` |
| `Code` | 文中のコード | `<code>` | `<Text>` |
| `Preformatted` | 空白や改行を保つコードブロック | `<pre>` | `<Text>` |
| `Time` | 日付や時刻。`dateTime` に機械可読な値を指定 | `<time>` | `<Text>` |
| `NoBreak` | 途中で改行しない語句 | `<span>` | `<Text>` |
| `Ruby` | ふりがな付きの漢字など上に読みを添えた文字 | `<ruby>` | `<Text>` |
| `RubyText` | `Ruby` の読み | `<rt>` | `<Text>` |

## 進捗と読み込み

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `Progress` | 作業の進捗 | `<progress>` | `<View>`、ロール `progressbar` |
| `Meter` | ディスク使用量やパスワードの強度などの指標 | `<meter>` | Hozo のコンポーネント |
| `Skeleton` | 読み込み中の場所を確保する表示。読み上げを省き、動きを減らす設定では静止 | `<div>` | `<Animated.View>` |

## 動作をそのまま使い、外観を指定する

キー操作と読み上げに対応したスタイルなしのコントロールです。各部のクラスは[パターンとフォーム](../patterns-and-form/)、スタイル付きの例は[コンポーネント](../../components/)を参照してください。

| プリミティブ | 用途 |
| --- | --- |
| `Dialog` | 回答または閉じる操作が必要なウィンドウ |
| `Menu` | 操作一覧を開くボタン |
| `Listbox` | 選択肢の一覧 |
| `Combobox` | 入力で選択肢を絞り込む欄 |
| `CommandPalette` | ページの手前に開く検索可能なコマンド一覧 |
| `ColorPicker` | 色見本、スライダー、16 進コードでの色選択 |
| `OtpInput` | 1 桁ずつ枠を分けて表示するワンタイムコード |
| `Pagination` | 前後の移動とページ番号 |
| `Breadcrumb` | 現在のページまでの経路を示すリンク |
| `Stepper` | 手順と現在の位置 |
| `Avatar` | 人物の写真。なければイニシャル |
| `Badge` | 短いラベルや件数 |
| `Chip` | オンとオフの切り替えや削除ができる小さなラベル |

## 描画

`@hozo/svg` からインポートします。[SVG](../../graphics-and-media/svg/) を参照してください。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `Svg` | `Svg.Rect` や `Svg.Path` などで構成する図 | `<svg>`、ロール `img` | `<Svg>`、ロール `image` |

## React Native から移行するコード

既存の React Native アプリを Web で動かすために `@hozo/rn-compat` からインポートします。新規コードには上のプリミティブを使います。

| プリミティブ | 用途 | Web | React Native |
| --- | --- | --- | --- |
| `ActivityIndicator` | 読み込み中の回転表示 | Hozo のコンポーネント | `<ActivityIndicator>` |
| `AnimatedView` | React Native の `Animated` 用の `Animated.View` | Hozo のコンポーネント | `<Animated.View>` |
| `Modal` | 画面全体を覆うレイヤー。新規コードでは `Dialog` を使用 | Hozo のコンポーネント | `<Modal>` |
| `TouchableOpacity` | 押している間は薄くなる領域。新規コードでは `Pressable` を使用 | Hozo のコンポーネント | `<TouchableOpacity>`、ロール `button` |
| `TouchableWithoutFeedback` | 外枠を追加せずに 1 つの子を押せるようにする要素。新規コードでは `Pressable` を使用 | Hozo のコンポーネント | `<TouchableWithoutFeedback>`、ロール `button` |

## 出力の詳細

自分のコードのコンパイル結果は[プレイグラウンド](../../../../repl/)または `npx @hozo/cli show` で確認できます。[開発者向けリファレンス](https://github.com/iray-tno/hozo/blob/main/docs/primitives.md)には各プリミティブの例の出力全体と、それを保証するテストが載っています。
