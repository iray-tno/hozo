---
title: "チュートリアル：iOS と Android でダッシュボードを作る"
description: "売上ダッシュボードのデータとグラフを React Native アプリで再利用し、ステップごとに Metro でビルドします。"
---

[Web 版の売上ダッシュボード](../tutorial/)の続きです。サンプルデータとグラフのコンポーネントはそのまま使います。ネイティブでは画面にセーフエリアを確保し、CSS の overflow によるスクロールをスクロールビューに置き換えます。ブラウザや WebView は使いません。

配布用パッケージの検証では、各ステップを Metro で iOS と Android 向けにビルドします。最終画面は Android エミュレーターと iOS シミュレーターでも動かします。検証範囲の違いは「[CI での検証](#ci-での検証)」を参照してください。

## 1. Metro を設定して数値を表示する

[Metro の導入ガイド](../getting-started/metro/)を参考に、React Native CLI でアプリが起動するところまで準備してください。アプリ名、`index.js`、各プラットフォームのプロジェクトはそのまま使います。Expo ではガイドの説明に従って `expo/metro-config` を使います。以下のビルドは React Native CLI で検証しています。

```sh
npm install --save-dev @hozo/metro @hozo/compiler
npm install @hozo/core @hozo/ui react-native-safe-area-context
```

Metro の設定を次の内容に置き換えます。設定ファイルが 2 つにならないよう、スターターの `metro.config.js` を `metro.config.cjs` に改名してください。

```js title="metro.config.cjs"
const { getDefaultConfig } = require('@react-native/metro-config')
const { withHozo } = require('@hozo/metro/config')

module.exports = withHozo(getDefaultConfig(__dirname), { css: 'theme.css' })
```

```css title="theme.css"
@import "tailwindcss";
@import "@hozo/ui/theme.css";
```

[Web 版のステップ 2](../tutorial/#2-ページをレイアウトする) から `src/data.ts` をそのままコピーします。次のファイルは、指定したパスに合わせてアプリのルートと `src/` の下に配置します。

TypeScript で型チェックする場合は、`.ts` と `.tsx` を明記したインポートが使えるよう、`tsconfig.json` で `allowImportingTsExtensions` を `true` にしてください。

```tsx title="App.tsx"
import { Heading, ScrollView, View } from '@hozo/core'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'

import { DashboardBody } from './src/DashboardBody.tsx'

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView className="flex-1 bg-hozo-surface-sunken">
          <View className="gap-4 p-4">
            <Heading level={1} className="text-2xl font-bold text-hozo-text">
              Sales overview
            </Heading>
            <DashboardBody />
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
```

```tsx title="src/KeyFigures.tsx"
import { Text, View } from '@hozo/core'
import { Card, Stack } from '@hozo/ui'

import { money, ORDERS, REVENUE } from './data.ts'

export function KeyFigures() {
  const revenue = REVENUE.reduce((sum, month) => sum + month.online + month.store, 0)
  const online = REVENUE.reduce((sum, month) => sum + month.online, 0)
  const figures = [
    { label: 'Revenue', value: money(revenue) },
    { label: 'Online share', value: `${Math.round((online / revenue) * 100)}%` },
    { label: 'Orders this week', value: String(ORDERS.length) },
  ]

  return (
    <View className="gap-4">
      {figures.map((figure) => (
        <Card key={figure.label}>
          <Stack gap="tight">
            <Text className="text-sm text-hozo-text-muted">{figure.label}</Text>
            <Text className="text-2xl font-bold text-hozo-text">{figure.value}</Text>
          </Stack>
        </Card>
      ))}
    </View>
  )
}
```

```tsx title="src/DashboardBody.tsx"
import { KeyFigures } from './KeyFigures.tsx'

export function DashboardBody() {
  return <KeyFigures />
}
```

スマートフォンではカードが縦に並びます。`SafeAreaView` がシステムバーの領域を確保し、内容が画面の高さを超えると `ScrollView` でスクロールできるようになります。

## 2. グラフを再利用する

```sh
npm install @hozo/charts react-native-svg
```

React Native CLI で iOS 向けに開発している場合は、ネイティブの依存パッケージを追加した後に `npx pod-install` を実行し、アプリを再ビルドします。Android でも自動リンクで SVG レンダラーを組み込むために再ビルドします。Expo では `npx expo install react-native-svg react-native-safe-area-context` を実行して、SDK に対応するバージョンをインストールしてください。

[Web 版のステップ 3](../tutorial/#3-グラフを追加する) から `src/RevenueChart.tsx` をそのままコピーします。`LineChart` はネイティブの SVG レンダラーで描画され、`SegmentedControl` は Web 版と同じ React の状態とデータを使います。

```tsx title="src/DashboardBody.tsx"
import { KeyFigures } from './KeyFigures.tsx'
import { RevenueChart } from './RevenueChart.tsx'

export function DashboardBody() {
  return (
    <>
      <KeyFigures />
      <RevenueChart />
    </>
  )
}
```

## 3. 横にスクロールできる注文表を追加する

`Table` 関連のコンポーネントと `Badge` は引き続き使います。ブラウザで表を囲んでいた `overflow-x-auto` の要素を、横方向の `ScrollView` に置き換えます。表に最小幅を設定し、小さな画面でも列を無理に縮めず横にスクロールできるようにします。

```tsx title="src/RecentOrders.tsx"
import {
  Heading,
  ScrollView,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@hozo/core'
import { Badge, Card, Stack } from '@hozo/ui'

import { money, ORDERS } from './data.ts'

const TONE = { Paid: 'accent', Shipped: 'neutral', Refunded: 'danger' } as const
const HEADINGS = ['Order', 'Customer', 'Total', 'Status']

export function RecentOrders() {
  return (
    <Card>
      <Stack gap="normal">
        <Heading level={2} className="text-lg font-semibold text-hozo-text">
          Recent orders
        </Heading>
        <ScrollView horizontal>
          <Table accessibilityLabel="Recent orders" className="min-w-[440px]">
            <TableHeader>
              <TableRow>
                {HEADINGS.map((label) => (
                  <TableHead key={label} scope="col" className="p-2 font-semibold">
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {ORDERS.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="p-2">{order.id}</TableCell>
                  <TableCell className="p-2">{order.customer}</TableCell>
                  <TableCell className="p-2">{money(order.total)}</TableCell>
                  <TableCell className="p-2">
                    <Badge tone={TONE[order.status]}>{order.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollView>
      </Stack>
    </Card>
  )
}
```

```tsx title="src/DashboardBody.tsx"
import { KeyFigures } from './KeyFigures.tsx'
import { RecentOrders } from './RecentOrders.tsx'
import { RevenueChart } from './RevenueChart.tsx'

export function DashboardBody() {
  return (
    <>
      <KeyFigures />
      <RevenueChart />
      <RecentOrders />
    </>
  )
}
```

### CI での検証

配布用パッケージを使ったビルドでは、ステップごとにコンパイルとモジュール解決を確認します。[ダッシュボードの端末テスト](https://github.com/iray-tno/hozo/actions/workflows/native-dashboard.yml)では、ここに載せたコードから React Native CLI アプリの最終画面を組み立てます。ダッシュボードを開いて 3 つの数値を確認し、グラフを 6 か月から 3 か月に切り替えて元に戻します。続いて注文表を横にスワイプし、ページの先頭までスクロールして戻ります。

[Pixel 6 エミュレーター（Android API 34）と iPhone 16 シミュレーターでの検証結果](https://github.com/iray-tno/hozo/actions/runs/47231081726)はいずれも合格です。実行記録にはスクリーンショットと各プラットフォームの診断情報が残っています。実機での動作、ダークモード、TalkBack と VoiceOver の読み上げは検証範囲に含まれません。

### 端末で確認する

開発環境に合わせて React Native スターターの `npm run android` または `npm run ios` を実行します。3 つの数値が見えること、「3 months」をタップするとグラフの表示期間が変わること、表を横にスクロールしても画面全体を縦にスクロールできることを確認してください。システムのライトモードとダークモードを切り替え、両方でグラフのラベルと表の文字を確認しましょう。

TalkBack または VoiceOver で、期間の選択欄、グラフの値、注文表の見出しを確認します。Metro のビルドや自動タッチテストだけでは、実際に何が読み上げられるかまではわかりません。
