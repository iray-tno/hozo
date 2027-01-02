---
title: "チュートリアル：売上ダッシュボードを作る"
description: "Vite のスターターから始めて、カード、グラフ、表を備えた小さなダッシュボードを Hozo で作ります。"
---

このチュートリアルでは、3 つの数値を示すカード、表示期間を切り替えられる折れ線グラフ、最近の注文をまとめた表を組み合わせ、売上ダッシュボードを作ります。各ステップで出力を確認しながら、Hozo が基本要素、Tailwind のクラス、コンポーネントをビルド時にどう変換するかを見ていきます。

CI では配布用にパッケージ化したものを使い、各ステップのコードを掲載どおりに順番にビルドしています。Vite 8 の動作に必要な Node.js 20.19 以上を用意してください。

## 1. Vite のスターターで始める

[導入ガイド](../getting-started/vite/)で紹介した Vite、React、Hozo のプラグインを設定済みのプロジェクトから始めます。

```sh
npm create hozo@latest dashboard -- --template vite
cd dashboard
npm run dev
```

`npm run dev` が表示したアドレスを開きます。「Hello, Hozo」と、押すと数が増えるボタンが表示されるはずです。ローカルにインストールせずに進めたい場合は、[StackBlitz でスターターを開いて](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/vite)ください。

設定は 2 つのファイルにあります。`vite.config.ts` では `react()` の前に `hozo()` を追加し、スタイルシート `src/theme.css` にはデザイントークンを定義しています。詳しくは Vite の導入ガイドを参照してください。

## 2. ページをレイアウトする

`@hozo/ui` には、カード、スタック、バッジ、セグメントコントロールなど、ダッシュボードに必要な部品がそろっています。まずインストールしましょう。

```sh
npm install @hozo/ui
```

各コンポーネントは `bg-hozo-surface` や `text-hozo-text` などの独自のデザイントークンを使います。スターターのトークンと一緒に使えるよう、テーマにインポートします。

```css title="src/theme.css"
@import "tailwindcss";
@import "@hozo/ui/theme.css";

@theme {
  --color-brand: oklch(62% 0.19 258);
}
```

これらのトークンはシステムのライトモードとダークモードに合わせて切り替わります。

バックエンドがなくてもページに表示できるよう、サンプルデータをファイルに用意します。

```ts title="src/data.ts"
// Static data: this tutorial is about the screen, not a backend.

// A `type`, not an `interface`: a chart takes `Record<string, unknown>` rows,
// and only a type alias is assignable to one.
export type Month = { month: string; online: number; store: number }

export const REVENUE: readonly Month[] = [
  { month: 'Jul', online: 58_400, store: 35_200 },
  { month: 'Aug', online: 61_900, store: 33_800 },
  { month: 'Sep', online: 64_200, store: 37_600 },
  { month: 'Oct', online: 69_700, store: 39_100 },
  { month: 'Nov', online: 78_300, store: 44_500 },
  { month: 'Dec', online: 91_600, store: 52_300 },
]

export type Status = 'Paid' | 'Shipped' | 'Refunded'

export interface Order {
  id: string
  customer: string
  total: number
  status: Status
}

export const ORDERS: readonly Order[] = [
  { id: '#1048', customer: 'Aiko Tanaka', total: 64, status: 'Paid' },
  { id: '#1047', customer: 'Marcus Lee', total: 45, status: 'Shipped' },
  { id: '#1046', customer: 'Sofia Rossi', total: 54, status: 'Shipped' },
  { id: '#1045', customer: 'Noah Martin', total: 56, status: 'Refunded' },
]

export const money = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)
```

スターターのカウンターを、ヘッダーと 3 つの数値を表示する画面に置き換えます。

```tsx title="src/App.tsx"
import { Header, Heading, Main, Section, Text, View } from '@hozo/core'
import { Card, Stack } from '@hozo/ui'

import { money, ORDERS, REVENUE } from './data.ts'

export default function App() {
  const revenue = REVENUE.reduce((sum, month) => sum + month.online + month.store, 0)
  const online = REVENUE.reduce((sum, month) => sum + month.online, 0)
  const figures = [
    { label: 'Revenue', value: money(revenue) },
    { label: 'Online share', value: `${Math.round((online / revenue) * 100)}%` },
    { label: 'Orders this week', value: String(ORDERS.length) },
  ]

  return (
    <View className="min-h-screen bg-hozo-surface-sunken">
      <Header className="border-b border-hozo-border bg-hozo-surface px-6 py-4">
        <Heading level={1} className="text-2xl font-bold text-hozo-text">
          Sales overview
        </Heading>
      </Header>
      <Main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
        <Section accessibilityLabel="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {figures.map((figure) => (
            <Card key={figure.label}>
              <Stack gap="tight">
                <Text className="text-sm text-hozo-text-muted">{figure.label}</Text>
                <Text className="text-2xl font-bold text-hozo-text">{figure.value}</Text>
              </Stack>
            </Card>
          ))}
        </Section>
      </Main>
    </View>
  )
}
```

ブラウザに数値を示すカードが並びます。開発者ツールで要素を確認してみましょう。

- `Header` は `<header>`、`Main` は `<main>`、`Heading level={1}` は `<h1>` になります。スクリーンリーダーでそれぞれに直接移動できます。
- `accessibilityLabel` を付けた `Section` は `<section aria-label="Key figures">` になり、名前の付いた領域として認識されます。
- 基本要素に指定したクラスは、ビルド時に通常の CSS クラスに変換されています。実行時にスタイルを処理する必要はありません。

HTML タグを直接書かずに React Native の `View` や `Text` を使ったので、同じコンポーネントを iOS と Android の React Native 向けにもコンパイルできます。

## 3. グラフを追加する

```sh
npm install @hozo/charts
```

グラフを別のファイルに切り出し、表示期間をグラフ自身の状態として管理します。

```tsx title="src/RevenueChart.tsx"
import { LineChart } from '@hozo/charts'
import { Heading, View } from '@hozo/core'
import { Card, SegmentedControl, Stack } from '@hozo/ui'
import { useState } from 'react'

import { money, REVENUE } from './data.ts'

const RANGES = [
  { value: '3', label: '3 months' },
  { value: '6', label: '6 months' },
]

export function RevenueChart() {
  const [range, setRange] = useState('6')
  const months = REVENUE.slice(-Number(range))

  return (
    <Card>
      <Stack gap="normal">
        <View className="flex flex-row flex-wrap items-center justify-between gap-2">
          <Heading level={2} className="text-lg font-semibold text-hozo-text">
            Revenue by month
          </Heading>
          <SegmentedControl
            options={RANGES}
            accessibilityLabel="Range"
            value={range}
            onValueChange={setRange}
          />
        </View>
        <LineChart
          accessibilityLabel="Revenue by month, online and in store"
          data={months}
          x={{ key: 'month', label: 'Month' }}
          y={{ label: 'Revenue', format: money }}
          series={[
            { key: 'online', label: 'Online' },
            { key: 'store', label: 'In store' },
          ]}
          height={260}
          points
        />
      </Stack>
    </Card>
  )
}
```

数値のカードの下にグラフを追加します。

```tsx title="src/App.tsx"
import { Header, Heading, Main, Section, Text, View } from '@hozo/core'
import { Card, Stack } from '@hozo/ui'

import { money, ORDERS, REVENUE } from './data.ts'
import { RevenueChart } from './RevenueChart.tsx'

export default function App() {
  const revenue = REVENUE.reduce((sum, month) => sum + month.online + month.store, 0)
  const online = REVENUE.reduce((sum, month) => sum + month.online, 0)
  const figures = [
    { label: 'Revenue', value: money(revenue) },
    { label: 'Online share', value: `${Math.round((online / revenue) * 100)}%` },
    { label: 'Orders this week', value: String(ORDERS.length) },
  ]

  return (
    <View className="min-h-screen bg-hozo-surface-sunken">
      <Header className="border-b border-hozo-border bg-hozo-surface px-6 py-4">
        <Heading level={1} className="text-2xl font-bold text-hozo-text">
          Sales overview
        </Heading>
      </Header>
      <Main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
        <Section accessibilityLabel="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {figures.map((figure) => (
            <Card key={figure.label}>
              <Stack gap="tight">
                <Text className="text-sm text-hozo-text-muted">{figure.label}</Text>
                <Text className="text-2xl font-bold text-hozo-text">{figure.value}</Text>
              </Stack>
            </Card>
          ))}
        </Section>
        <RevenueChart />
      </Main>
    </View>
  )
}
```

表示期間を 3 か月と 6 か月の間で切り替えると、グラフが描き直されます。

- グラフは SVG で描画され、`accessibilityLabel` が名前になります。同じ数値を `<table>` にも出力するため、スクリーンリーダーでは線の形を追わずに、`money` で書式を整えた月ごとの金額を確認できます。
- `SegmentedControl` は「Range」という名前の `radiogroup` になります。矢印キーで選択肢の間を移動できます。

## 4. 表を追加する

```tsx title="src/RecentOrders.tsx"
import {
  Heading,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  View,
} from '@hozo/core'
import { Badge, Card, Stack } from '@hozo/ui'

import { money, ORDERS } from './data.ts'

const TONE = { Paid: 'accent', Shipped: 'neutral', Refunded: 'danger' } as const

const head =
  'border-b border-hozo-border px-3 py-2 text-left text-xs font-semibold uppercase text-hozo-text-muted'
const cell = 'border-b border-hozo-border-subtle px-3 py-2 text-left text-sm text-hozo-text-body'

export function RecentOrders() {
  return (
    <Card>
      <Stack gap="normal">
        <Heading level={2} className="text-lg font-semibold text-hozo-text">
          Recent orders
        </Heading>
        {/* On a phone the table scrolls inside its card, not the whole page. */}
        <View className="overflow-x-auto">
          <Table accessibilityLabel="Recent orders" className="w-full border-collapse">
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className={head}>
                  Order
                </TableHead>
                <TableHead scope="col" className={head}>
                  Customer
                </TableHead>
                <TableHead scope="col" className={head}>
                  Total
                </TableHead>
                <TableHead scope="col" className={head}>
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ORDERS.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className={cell}>{order.id}</TableCell>
                  <TableCell className={cell}>{order.customer}</TableCell>
                  <TableCell className={cell}>{money(order.total)}</TableCell>
                  <TableCell className={cell}>
                    <Badge tone={TONE[order.status]}>{order.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </View>
      </Stack>
    </Card>
  )
}
```

作成した表をグラフの下に追加します。

```tsx title="src/App.tsx"
import { Header, Heading, Main, Section, Text, View } from '@hozo/core'
import { Card, Stack } from '@hozo/ui'

import { money, ORDERS, REVENUE } from './data.ts'
import { RecentOrders } from './RecentOrders.tsx'
import { RevenueChart } from './RevenueChart.tsx'

export default function App() {
  const revenue = REVENUE.reduce((sum, month) => sum + month.online + month.store, 0)
  const online = REVENUE.reduce((sum, month) => sum + month.online, 0)
  const figures = [
    { label: 'Revenue', value: money(revenue) },
    { label: 'Online share', value: `${Math.round((online / revenue) * 100)}%` },
    { label: 'Orders this week', value: String(ORDERS.length) },
  ]

  return (
    <View className="min-h-screen bg-hozo-surface-sunken">
      <Header className="border-b border-hozo-border bg-hozo-surface px-6 py-4">
        <Heading level={1} className="text-2xl font-bold text-hozo-text">
          Sales overview
        </Heading>
      </Header>
      <Main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
        <Section accessibilityLabel="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {figures.map((figure) => (
            <Card key={figure.label}>
              <Stack gap="tight">
                <Text className="text-sm text-hozo-text-muted">{figure.label}</Text>
                <Text className="text-2xl font-bold text-hozo-text">{figure.value}</Text>
              </Stack>
            </Card>
          ))}
        </Section>
        <RevenueChart />
        <RecentOrders />
      </Main>
    </View>
  )
}
```

`Table`、`TableHead`、`TableCell` は、列見出しに `<th scope="col">` を使う `<table>` になります。スクリーンリーダーで行内を移動すると「Customer」などの列見出しが読み上げられます。React Native でも同じコンポーネントが表の行やセルの役割を伝えます。

## 5. ビルドする

```sh
npm run build
```

`dist/` に HTML、1 つのスタイルシート、JavaScript が出力されます。そのまま静的サイトとして公開できます。`npm run preview` で公開前の表示を確認しましょう。

## 次に試すこと

- [完成版のダッシュボード](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/dashboard)にはフォーム、新規注文用のダイアログ、さらに多くのグラフがあります。コードは [`templates/dashboard`](https://github.com/iray-tno/hozo/tree/main/templates/dashboard) にあります。
- [コンポーネント一覧](../components/)で `@hozo/ui` の全コンポーネントを、[グラフ一覧](../graphics-and-media/charts/)で利用できるグラフを確認できます。
- [スタイルの解決方法](../guides/styles/)では、ビルド時にコンパイルされる部分と実行時に残る部分を説明します。
- [iOS と Android でダッシュボードを作る](../tutorial-native/)では、今回のデータとグラフを React Native アプリで再利用します。
