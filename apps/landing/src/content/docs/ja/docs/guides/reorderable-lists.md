---
title: "並べ替え可能なリスト"
description: "Web と React Native で同じ SortableList を使い、ドラッグ、キーボード、スクリーンリーダーで項目を並べ替えられるようにします。"
sidebar:
  order: 8
---

`@hozo/patterns` の `SortableList` を使うと、縦一列、横一列、グリッドに並んだ項目の順序を利用者が変更できます。ドラッグ、キーボード、スクリーンリーダーの操作方法は環境によって異なりますが、API は共通なので Web と React Native で同じコードを使えます。

まず[導入ガイド](../../getting-started/)に従って、プロジェクトのビルドに Hozo を組み込んでください。次に、例でインポートする 2 つのパッケージをインストールします。

```sh
npm install @hozo/patterns @hozo/primitives
```

```tsx
import { SortableHandle, SortableList } from '@hozo/patterns'
import { Text, View } from '@hozo/primitives'
import { useState } from 'react'

interface Entry {
  id: string
  dir: string
}

export function PathEditor({ initial }: { initial: Entry[] }) {
  const [entries, setEntries] = useState(initial)
  return (
    <SortableList
      items={entries}
      keyExtractor={(entry) => entry.id}
      itemLabel={(entry) => entry.dir}
      accessibilityLabel="PATH entries"
      onReorder={({ from, to }) => setEntries((current) => move(current, from, to))}
      renderItem={({ item, dragging }) => (
        <View className={dragging ? 'flex-row gap-3 bg-indigo-50' : 'flex-row gap-3'}>
          <SortableHandle accessibilityLabel={`Move ${item.dir}`}>
            <Text>≡</Text>
          </SortableHandle>
          <Text>{item.dir}</Text>
        </View>
      )}
    />
  )
}

function move<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items]
  const [moved] = next.splice(from, 1)
  if (moved !== undefined) next.splice(to, 0, moved)
  return next
}
```

## 順序はアプリで管理する

`SortableList` は制御コンポーネントです。各行の位置と大きさを測り、ドラッグ中は行を移動し、ドロップ時に `onReorder` に `{ key, from, to }` を渡します。次に表示する順序は、アプリが次の描画で渡す `items` で決まります。

- **移動を反映すると、各行が新しい位置に収まります。** 直前に表示されていた位置から新しい位置までスライドします。
- **`items` を変更しなければ移動は取り消されます。** 行は元の位置にスライドして戻ります。移動の可否を検証したり、保存が完了するまで以前の順序を保ったりするときに使えます。
- **ドラッグを開始した位置に戻してドロップした場合、コールバックは呼ばれません。**
- **アプリ側で順序を変えても行はスライドします。** たとえば元に戻す操作、「並べ替え」ボタン、行内の入力欄に設定したショートカットなどです。自動で読み上げられるのはドラッグ、ハンドル上のキー入力、ハンドルのアクションによる移動だけです。独自の操作の結果は `@hozo/behaviors` の `useAnnounce` で伝えてください。同じ更新で行の追加や削除も行った場合はスライドしません。

`PATH` のように順序に意味がある場合は `ordered` を渡します。Web では `<ol>` が出力されます。

## キーには ID を使う

`keyExtractor` は、行を移動しても変わらないキーを各行に割り当てる必要があります。キーが変わらないことで、並べ替えの前後で行の要素が維持され、ハンドルにフォーカスが残ります。

キーにはアプリが割り当てた ID を使います。表示テキストは複数の行で同じになることがあります。たとえば `PATH` には同じディレクトリを 2 回指定できます。表示テキストをキーにすると重複が生じ、意図しない行が移動してしまいます。

`itemLabel` には読み上げにだけ使うテキストを指定します。「/usr/bin を全 5 件中の 3 番目に移動しました」のように使われます。

## ドラッグはハンドルから始める

行をつかめるのは `SortableHandle` の部分だけです。行のほかの部分ではボタンやリンクの操作、テキストの選択ができます。スマートフォンでは行の上を縦にスワイプしてページをスクロールできます。

各ハンドルにはどの行かがわかる `accessibilityLabel` を付けてください。複数のハンドルがあると「移動」だけでは対象を区別できません。ハンドルの中には記号、アイコン、スタイルを設定した `View` などを自由に置けます。文字列を直接渡すと React Native では自動的に `Text` で囲まれます。

## キーボードとスクリーンリーダー

Web ではハンドルはボタンです。

| キー | 動作 |
| --- | --- |
| スペースまたは Enter | 行をつかむ、またはドロップする |
| 行をつかんだ状態で ↑ / ↓ | 1 つ前か後ろに移動する |
| Escape | つかんだときの位置に戻す |
| Tab | ドロップして次にフォーカスを移す |
| Alt+↑ / Alt+↓ | 行をつかまずに 1 つ前か後ろに移動する |

行をつかむ、移動する、ドロップする、元に戻すという各操作が、位置とともにライブリージョンを通じて読み上げられます。操作中はハンドルにフォーカスが残り、キーボードで移動するときだけフォーカスリングが表示されます。

React Native ではハンドルからスクリーンリーダーのアクションを実行します。縦のリストでは「上へ移動」「下へ移動」「一番上へ移動」「一番下へ移動」、横のリストやグリッドでは「前へ移動」「後ろへ移動」「先頭へ移動」「末尾へ移動」です。iOS では VoiceOver のローターの「アクション」、Android では TalkBack のアクションメニューに表示されます。その行の位置から実行できる移動だけが候補になります。

読み上げる文とアクション名は [Hozo の国際化機能](../../reference/behaviors/)を通じて提供されるので、ほかのメッセージと同様に翻訳できます。

## グリッドと横方向のリスト

クラスで行の配置を決め、そのレイアウトを `layout` で指定します。

```tsx
<SortableList
  layout="grid"
  className="flex flex-row flex-wrap"
  itemClassName="w-1/3 p-1"
  {...props}
/>
```

| `layout` | ドラッグ中の行の動き | Web の矢印キー |
| --- | --- | --- |
| `vertical`（既定） | 上下に移動 | ↑ / ↓ |
| `horizontal` | 左右に移動 | ← / → |
| `grid` | 縦横に移動し、最も近い位置に収まる | ← / → で順番に移動し、↑ / ↓ で上下の段に移動 |

左右の動きは書字方向に従います。グリッドではセルの大きさをそろえると滑らかに動きます。ドラッグ中はほかのセルが互いの位置に移動するため、大きさが異なると正確な位置に収まるのはドロップ後になります。

## リスト間で行を移動する

複数のリストを `SortableScope` で囲み、それぞれに `id` を付けます。

```tsx
const insert = (cards: Card[], index: number, card: Card) => [
  ...cards.slice(0, index),
  card,
  ...cards.slice(index),
]

<SortableScope
  onMove={({ key, from, to }) =>
    setBoard((board) => ({
      ...board,
      [from.list]: board[from.list].filter((card) => card.id !== key),
      [to.list]: insert(board[to.list], to.index, cards[key]),
    }))
  }
>
  <SortableList id="todo" accessibilityLabel="To do" items={board.todo} {...props} />
  <SortableList id="done" accessibilityLabel="Done" items={board.done} {...props} />
</SortableScope>
```

- **`onMove`** はリスト間の移動で呼ばれ、`from` と `to` がそれぞれ `{ list, index }` の形で渡ります。同じリスト内の移動では引き続きそのリストの `onReorder` が呼ばれます。どちらも項目を更新しなければ移動を取り消せます。
- **キーはスコープ全体で一意にします。** リストごとに割り当てる場合も、ほかのリストと重複しないようにします。
- **各リストに `accessibilityLabel` を付けます。** 「計画を未着手から完了に移動しました。全 4 件中の 2 番目です」のように読み上げるために使われます。
- **空のリストにもドロップできます。** リストの延長上ならどこでもよく、列が並ぶボードならその列の下も対象です。`disabled` のリストは行を受け付けません。

| 操作方法 | 別のリストへの移動 |
| --- | --- |
| ポインターまたは指 | 移動先まで行をドラッグする |
| キーボード | 行をつかみ、`]` で次のリスト、`[` で前のリストに移動する |
| React Native のスクリーンリーダー | 「完了へ移動」など、移動先ごとに用意されたハンドルのアクションを使う |

各リストはスコープ内のどこに置いてもよく、個別にスクロールできます。ドラッグ中の行はすべてのリストの手前に描画されます。React Native ではスコープの親全体を覆うビューに描画するため、移動中の行が途中で切れない位置にスコープを置きます。特にリストより小さい `overflow-hidden` のビューがあれば、その外側に配置してください。

## フォルダーやごみ箱に行をドロップする

`SortableTarget` はフォルダーやごみ箱のように、上に行をドロップして操作する対象です。リストと同じ `SortableScope` 内に置きます。

```tsx
<SortableScope>
  <SortableList id="inbox" accessibilityLabel="Inbox" items={mail} {...props} />
  <SortableTarget
    id="trash"
    accessibilityLabel="Trash"
    onDrop={({ key }) => setMail((mail) => mail.filter((item) => item.id !== key))}
  >
    {({ over }) => <TrashCan open={over} />}
  </SortableTarget>
</SortableScope>
```

- **`onDrop`** には `{ key, from: { list, index } }` が渡ります。行の処理はアプリで決めます。項目を変更しなければドロップを拒否できます。
- **`over`** は行がターゲットの上にある間 `true` になります。Web では要素に `data-over` も付きます。
- ポインター操作では、ポインターがターゲット内に入る必要があります。キーボードではほかのリストと同様に `[` と `]` でページの並び順に移動できます。React Native ではハンドルに「ごみ箱にドロップ」などのアクションが加わります。
- 行がなくなるとフォーカスも失われるので、同じ位置に来た行へフォーカスを移します。
- スコープに `onMove` が必要なのはリストが複数ある場合だけです。
- React Native では、ドラッグでスクロールする `ScrollView` の中にターゲットがある場合、ターゲットにも同じ `scrollRef` を渡します。

## 画面に収まらないリスト

行をスクロール領域の端に近づけると、横方向のリストでは左右に、それ以外では上下にスクロールします。ポインターが端に近いほど速くなり、リストの端で止まります。Web では矢印キーで移動した行も画面に入るようスクロールします。

Web ではリストがスクロール可能な親要素かウィンドウを自動で見つけるため、設定は不要です。固定パネル内や、モーダルでページのスクロールをロックしている場合は、ページ自体は動きません。

React Native では周囲の `ScrollView` を自動で見つけられないので、その ref を渡します。Web はこのプロパティを無視するため、両方で同じコードを使えます。

```tsx
const scroller = useRef<ComponentRef<typeof ScrollView>>(null)

<ScrollView ref={scroller}>
  <SortableList scrollRef={scroller} {...props} />
</ScrollView>
```

### 表示範囲に合わせて描画する

高さのそろった行が数百件、数千件ある縦のリストでは、`rowHeight` を渡します。必要に応じて `overscan` も指定できます（既定値は `5`）。

```tsx
<SortableList
  items={rows}
  rowHeight={44}
  overscan={5}
  style={{ height: 400, overflowY: 'auto' }}
  {...props}
/>
```

マウントされたままになるのは、表示中の行、その前後の `overscan` で指定した範囲、操作中の行だけです。操作中の行が残るので、開始位置から何百行もスクロールしてもポインターキャプチャ、キーボードフォーカス、スクリーンリーダーのアクションが維持されます。React Native ではこのモードの `SortableList` が自身の `ScrollView` を描画するため、`style` または `className` で表示領域のサイズを指定し、`scrollRef` は省略します。Web ではマウントされた各 `<li>` に `aria-setsize` と `aria-posinset` が付くので、スクリーンリーダーはリスト全体の件数を読み上げられます。

この機能は `SortableScope` の外にある単独の縦方向リストで使えます。

## 移動を無効にする

- **`isDisabled(item)`** で特定の行のハンドルを無効にします。その行はつかめなくなりますが、ほかの行はその位置を通過できます。
- **`disabled`** はリスト全体の操作を無効にします。保存中などに使います。

## スタイルの指定

リストには `className` と `style`、各行の外枠には `itemClassName` と `itemStyle` を指定します。`SortableHandle` にも `className` と `style` を渡せます。`renderItem` が受け取る `dragging` は、ポインターに追従している行やキーボードでつかんだ行で `true` になります。その行が浮いて見えるようにするなど、外観の変更に使えます。

### 行の代わりにプレビューを表示する

既定では行自体がポインターに追従します。小さなチップなど別のものをドラッグしたい場合は `renderPreview` を渡します。

```tsx
<SortableList
  renderPreview={({ item }) => <Chip>{item.name}</Chip>}
  renderItem={({ item, dragging }) => (
    <View style={{ opacity: dragging ? 0.4 : 1 }}>{/* ... */}</View>
  )}
  {...props}
/>
```

この場合、行自体はドロップすると収まる位置に残ります。`SortableScope` 内の別のリストの上に移動すると元の行は隠れ、移動先のリストに空きが表示されます。プレビューは視覚的な表示専用で、スクリーンリーダーには通知されません。キーボード操作では行自体が移動します。

行のスライド時間は 150 ミリ秒です。動きを減らす設定（ブラウザの `prefers-reduced-motion`、React Native ではシステム設定）が有効な場合、スライドせずに移動します。

## 現時点での制約

`rowHeight` を使って表示範囲だけを描画できるのは、行の高さが固定された単独の縦方向リストです。行ごとに高さが異なるリスト、横方向のリスト、グリッド、`SortableScope` によるリスト間の移動には対応していません。

React Native の `ScrollView` 内で指を置いた瞬間から素早くドラッグすると、スクロール操作として処理される場合があります。これは React Native での Hozo のドラッグ操作全般に共通し、`Slider`、`Splitter`、`BottomSheet` でも起こります。

上の `PATH` エディターは Storybook の [Showcase / Shared Web and Native / Reorder Path](../../../../storybook/?path=/story/showcase-shared-web-and-native--reorder-path) で試せます。
