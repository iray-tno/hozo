---
title: "診断コード"
description: "Hozo の診断コードごとに意味、発生例、実際のメッセージを確認できます。"
sidebar:
  order: 10
---

ビルドで見つかった問題には `A11Y_DUPLICATE_ID` などのコードが付きます。`npx @hozo/cli explain A11Y_DUPLICATE_ID` でインストール済みのバージョンの説明を確認できます。以下の出力例は端末で照合できるよう英語のまま掲載しています。

- **エラー**があるとビルドが止まります。
- **警告**や**ヒント**が出てもビルドは続きます。
- **監査のみ**の項目はビルドでは表示されず、`hozo dry-fit` と `hozo show` に表示されます。

ビルドせずにプロジェクト全体を検査するには[ビルド、CI、エージェントでの診断](../../guides/diagnostics/)を参照してください。

## アクセシビリティ

| コード | 意味 | 種別 |
| --- | --- | --- |
| [`A11Y_DIALOG_WITHOUT_DISMISS`](#a11y_dialog_without_dismiss) | 閉じられない `Dialog` | 警告 |
| [`A11Y_DUPLICATE_ID`](#a11y_duplicate_id) | 同じファイル内で ID が重複 | 警告 |
| [`A11Y_HEADING_LEVEL_SKIPPED`](#a11y_heading_level_skipped) | 見出しレベルの飛び越し | 警告 |
| [`A11Y_HIDDEN_BUT_FOCUSABLE`](#a11y_hidden_but_focusable) | 支援技術から隠した要素に Tab で移動できる | 警告 |
| [`A11Y_INTERACTIVE_NESTING`](#a11y_interactive_nesting) | 操作要素の入れ子 | 警告 |
| [`A11Y_INTERACTIVE_WITHOUT_ROLE`](#a11y_interactive_without_role) | 操作可能な要素のロールが不明 | 警告 |
| [`A11Y_LABEL_NOT_IN_NAME`](#a11y_label_not_in_name) | 表示中の文字がアクセシブルネームに含まれない | 警告 |
| [`A11Y_MISSING_ACCESSIBLE_NAME`](#a11y_missing_accessible_name) | 必要なアクセシブルネームがない | 警告 |
| [`A11Y_NAME_NOT_FORWARDED`](#a11y_name_not_forwarded) | 指定したアクセシブルネームが渡されない | 警告 |
| [`A11Y_POSITIVE_TAB_INDEX`](#a11y_positive_tab_index) | 正の `tabIndex` | 警告 |
| [`A11Y_PRESS_WITHOUT_KEYBOARD`](#a11y_press_without_keyboard) | キー操作できない要素に押下処理がある | 警告 |
| [`A11Y_UNRESOLVED_ID`](#a11y_unresolved_id) | `useId()` の参照先がない | 警告 |
| [`ARIA_INCOMPLETE_PATTERN`](#aria_incomplete_pattern) | ARIA ロールに必須の指定が不足 | 警告 |
| [`ARIA_INVALID_VALUE`](#aria_invalid_value) | ARIA または React Native の値が不正 | 警告 |
| [`ARIA_NAME_PROHIBITED`](#aria_name_prohibited) | 名前を付けられないロール | 警告 |
| [`ARIA_PROP_NOT_ALLOWED`](#aria_prop_not_allowed) | ロールが受け付けない状態やプロパティ | 警告 |
| [`ARIA_UNKNOWN_ATTRIBUTE`](#aria_unknown_attribute) | 未知の ARIA 属性 | 警告 |

### `A11Y_DIALOG_WITHOUT_DISMISS`

**警告** · Web と Native

閉じられない `Dialog`。

Web の Escape と Android の戻るボタンは閉じる要求として届きます。要求を無視するとモーダルから抜け出せません。必要なプロパティの欠落なので、コンパイル時に検出できます。`onClose` を指定します。

発生例

```tsx
<Dialog open aria-label="Confirm">x</Dialog>
```

コンパイラの出力

> Dialog has no `onClose`, so Escape and the Android back button do nothing and the modal is a trap. Add `onClose`.

### `A11Y_DUPLICATE_ID`

**警告** · Web と Native

同じファイル内で ID が重複。

`aria-labelledby`、`aria-controls`、`aria-describedby` はいずれも最初の要素を参照します。参照自体は成立するので誤りに気付きにくくなります。各要素に固有の ID を付けてください。

発生例

```tsx
<View><View nativeID="x">a</View><View nativeID="x">b</View></View>
```

コンパイラの出力

> `nativeID="x"` is already used earlier in this file. Every `aria-labelledby` or `aria-controls` naming it resolves to the first one, so a reference meant for this element points at that one instead — and it points somewhere, which is why nothing looks wrong.

### `A11Y_HEADING_LEVEL_SKIPPED`

**警告** · Web と Native

見出しレベルの飛び越し。

スクリーンリーダーは見出しの階層を使って移動し、一覧を作ります。レベル 1 から 3 に飛ぶと、説明のないレベル 2 があるように聞こえます。ファイル内で隣り合う見出しの組を検査するため、最初の見出しがレベル 3 というだけでは報告しません。

発生例

```tsx
<View><Heading level={1}>a</Heading><Heading level={3}>b</Heading></View>
```

コンパイラの出力

> This heading is level 3 and the one before it is level 1, so the outline skips level 2. Screen readers navigate by that outline, and a jump reads as a section the listener was moved out of without being told. Levels are structure; use a type utility if what you wanted was a smaller heading.

### `A11Y_HIDDEN_BUT_FOCUSABLE`

**警告** · Web と Native

支援技術から隠した要素に Tab で移動できる。

`aria-hidden` は配下をアクセシビリティツリーから除きますが、Tab の移動順は変えません。フォーカスが移っても現在地が読み上げられず、見た目が正しくても操作できなくなります（WCAG 4.1.2）。同じツリー内の属性とフォーカス可能な子孫を検査します。

発生例

```tsx
<Pressable role="button" aria-label="Go" aria-hidden tabIndex={0} onPress={go}>x</Pressable>
```

コンパイラの出力

> This is hidden from assistive technology and still reachable by keyboard. `aria-hidden` takes the subtree out of the accessibility tree and leaves it in the tab order, so someone tabbing lands on a control a screen reader has been told is not there. Hide it from both — `display: none`, `hidden` or `inert`, or `tabIndex={-1}` on what can be focused — or from neither.

### `A11Y_INTERACTIVE_NESTING`

**警告** · Web と Native

操作要素の入れ子。

Web では無効な HTML になる場合があります。Native では VoiceOver や TalkBack が外側にフォーカスし、内側の操作に届かないことがあります。各操作に個別に到達できるか確認します。

発生例

```tsx
<Pressable role="button" aria-label="Outer" onPress={go}><Pressable role="button" aria-label="Inner" onPress={go}>x</Pressable></Pressable>
```

Web の出力

> This is a `button` inside a `button`, which the DOM does not allow: a browser meeting one moves the inner element out, so what renders is not what is written here. Before that it is ambiguous to everyone — a screen reader announces two controls in one place, and a press goes to whichever handler is closer. Put them side by side, or make the outer one a plain container.

Native の出力

> This `button` is inside a `button`. VoiceOver or TalkBack may focus the enclosing control instead. Check that each action can be reached independently, or place the controls side by side.

### `A11Y_INTERACTIVE_WITHOUT_ROLE`

**警告** · Web と Native

操作可能な要素のロールが不明。

`Pressable`、`TouchableOpacity`、`TouchableWithoutFeedback` の操作に合うロールを指定します。

発生例

```tsx
<Pressable onPress={go}>x</Pressable>
```

コンパイラの出力

> Interactive Pressable has no accessible role. Consider: accessibilityRole="button"

### `A11Y_LABEL_NOT_IN_NAME`

**警告** · Web と Native

表示中の文字がアクセシブルネームに含まれない。

操作要素の表示テキストを読み上げ名にも含めます。

発生例

```tsx
<Button onPress={go} aria-label="Send">Save</Button>
```

コンパイラの出力

> The accessible name `Send` does not include `Save`. Include the visible label so people can speak it to activate the control.

### `A11Y_MISSING_ACCESSIBLE_NAME`

**警告** · Native

必要なアクセシブルネームがない。

`TextInput` や `Dialog` など、メッセージに示された要素に名前を付けてください。ロールの指定とは別の問題です。`placeholder` は読み上げられないことがあり、入力すると消えて用途を確認できなくなるため、ラベルの代用にはなりません。

発生例

```tsx
<Image src="a.png" />
```

コンパイラの出力

> Image has no alternative text. Add `alt` (use an empty string for a decorative image) or `accessibilityLabel`.

### `A11Y_NAME_NOT_FORWARDED`

**警告** · Web と Native

指定したアクセシブルネームが渡されない。

React Native の `Modal` の型は View のプロパティを受け取りますが、ネイティブのホストはそれを転送しません。Web も同じ挙動です。型検査を通っても名前は出力も読み上げもされません。`ARIA_NAME_PROHIBITED` と違い、ARIA の制約が原因ではありません。

発生例

```tsx
<Modal visible={open} onRequestClose={close} aria-label="Settings">x</Modal>
```

コンパイラの出力

> `Modal` passes no accessibility props to the platform, on React Native or on Web, so this name is never announced. Use a `Dialog`, which is named and announced as a dialog, or put the name on a `View` inside the modal.

### `A11Y_POSITIVE_TAB_INDEX`

**警告** · Web と Native

正の `tabIndex`。

正の値を指定すると、ページ内で正の値を持たないすべての要素より先に移動します。部品の外側まで順序が変わり、ほかに何を表示するかで結果が変わります。

発生例

```tsx
<Pressable role="button" aria-label="Go" tabIndex={3} onPress={go}>x</Pressable>
```

コンパイラの出力

> `tabIndex={3}` puts this in front of every element on the page that has no positive tabIndex, not just the ones around it — so the tab order it produces depends on what else is rendered, including from components this one has never met. Use `tabIndex={0}` to join the natural order, and put the element where it belongs in the markup.

### `A11Y_PRESS_WITHOUT_KEYBOARD`

**警告** · Web と Native

キー操作できない要素に押下処理がある。

`View` の `onClick` はポインターで動きますが、Tab で移動できず、操作要素として読み上げられません。通常の `View` はどちらの環境でも `onPress` に対応せず、出力に残っても動作しません。

発生例

```tsx
<View role="button" aria-label="Go" onPress={go}>x</View>
```

コンパイラの出力

> `onPress` is not a prop a plain View has, on either platform: React Native puts it on `Pressable` and the DOM has no such event at all. It is carried into the output and does nothing there — not a missing keyboard path but a missing press. Use `Pressable`.

### `A11Y_UNRESOLVED_ID`

**警告** · Web と Native

`useId()` の参照先がない。

同じファイルで React の `useId()` が返した値を参照していますが、対象に割り当てていません。

発生例

```tsx
import { useId } from 'react'
import { TextInput } from '@hozo/core'
export function C() {
  const label = useId()
  return <TextInput aria-labelledby={label} />
}
```

コンパイラの出力

> `aria-labelledby` refers to a local `useId()` value with no target. Assign it to the intended element's `nativeID`.

### `ARIA_INCOMPLETE_PATTERN`

**警告** · Web と Native

ARIA ロールに必須の指定が不足。

仕様で要求される状態やプロパティを確認してください。画面は例外なく表示できても、読み上げで初めて不備が分かることがあります。

発生例

```tsx
<View role="checkbox">x</View>
```

コンパイラの出力

> `role="checkbox"` needs `aria-checked` to mean anything, and this element does not supply it. The element renders correctly either way; what changes is what a screen reader announces.

### `ARIA_INVALID_VALUE`

**警告** · Web と Native

ARIA または React Native の値が不正。

リテラル値が型、ロール、明示された範囲のいずれかと一致していません。

発生例

```tsx
<View role="button" aria-expanded="yes">Go</View>
```

コンパイラの出力

> Invalid value `yes` for `aria-expanded`. Expected one of false, true, undefined.

### `ARIA_NAME_PROHIBITED`

**警告** · Web と Native

名前を付けられないロール。

`generic` や `paragraph` などの明示的なロールは両環境で名前を禁止します。Web では HTML 要素の暗黙のロールも検査します。React Native の View や Text はロールを宣言せずにラベルを持てます。

発生例

```tsx
<View role="generic" aria-label="No">x</View>
```

コンパイラの出力

> `role="generic"` cannot carry an accessible name, so this `accessibilityLabel` may never be announced. Name something that can be named instead — a `Section` becomes a region, an `Article` and a `Nav` are landmarks — or give this element a role that takes one.

### `ARIA_PROP_NOT_ALLOWED`

**警告** · Web と Native

ロールが受け付けない状態やプロパティ。

仕様の表に基づき判定します。例えば `role="button"` が受け付けるのは `aria-expanded`、`aria-busy`、`aria-disabled` です。`accessibilityState={{ selected }}` は支援技術が利用できません。

発生例

```tsx
<View role="button" aria-label="Go" accessibilityState={{ selected: true }}>x</View>
```

コンパイラの出力

> `role="button"` does not take `aria-selected`. Assistive technology has nothing to do with it here, so the state is carried into the output and never announced.

### `ARIA_UNKNOWN_ATTRIBUTE`

**警告** · Web と Native

未知の ARIA 属性。

明示した `aria-*` の名前がコンパイラの ARIA 属性表にありません。綴りを確認してください。

発生例

```tsx
<View aria-lable="Save">Save</View>
```

コンパイラの出力

> Unknown ARIA attribute `aria-lable`. Check the spelling.

## クラス、スタイル、プロパティ

| コード | 意味 | 種別 |
| --- | --- | --- |
| [`CHARACTER_WIDTH_ESTIMATED`](#character_width_estimated) | Native で文字幅を推定 | ヒント |
| [`CLASS_NAME_ASSEMBLED`](#class_name_assembled) | 実行時にクラス名を組み立てている | 警告 |
| [`CLASS_NAME_PASSED_THROUGH`](#class_name_passed_through) | 受け取ったクラスをそのまま転送 | 監査のみ |
| [`CLASS_NOT_DRAWN_ON_NATIVE`](#class_not_drawn_on_native) | Native で描画できないクラス | 警告 |
| [`CLASS_NOT_IN_RUNTIME_MAP`](#class_not_in_runtime_map) | 実行時のクラスマップにないクラス | 警告 |
| [`DYNAMIC_CLASS_NAME_NOT_RESOLVED`](#dynamic_class_name_not_resolved) | 動的な `className` を解決できない | 警告 |
| [`DYNAMIC_PROP_NOT_RESOLVED`](#dynamic_prop_not_resolved) | ビルド時に必要なプロパティの値が未確定 | 警告 |
| [`FLEX_DIRECTION_UNSAID`](#flex_direction_unsaid) | `flex` の方向が未指定 | 警告 |
| [`FOCUSABLE_DISABLED_UNSUPPORTED`](#focusable_disabled_unsupported) | 無効な要素に `focusable` を指定 | 警告 |
| [`HOZO_ATTRIBUTE_IS_PRIVATE`](#hozo_attribute_is_private) | 内部属性 `data-hozo-*` を参照している | 警告 |
| [`INVALID_SEMANTIC_NESTING`](#invalid_semantic_nesting) | 意味構造に合わない入れ子 | 警告 |
| [`LOW_CONTRAST_TEXT_ON_SURFACE`](#low_contrast_text_on_surface) | 文字と背景のコントラストが 3:1 未満 | 警告 |
| [`MOTION_IGNORES_REDUCED_MOTION`](#motion_ignores_reduced_motion) | 動きを減らす設定が考慮されていない | ヒント |
| [`NOT_WIRED_ON_NATIVE`](#not_wired_on_native) | Native 向けの変換が未実装 | エラー |
| [`NOT_WIRED_ON_WEB`](#not_wired_on_web) | Web 向けの変換が未対応 | 警告 |
| [`PROP_COLLIDES_WITH_PLATFORM_NAME`](#prop_collides_with_platform_name) | 変換後にプロパティ名が衝突 | 警告 |
| [`PROP_HAS_NO_NATIVE_EQUIVALENT`](#prop_has_no_native_equivalent) | 対応する Native プロパティがない | 警告 |
| [`ROLE_HAS_NO_WEB_EQUIVALENT`](#role_has_no_web_equivalent) | Web に対応するロールがない | 警告 |
| [`STYLEX_NOT_LOWERED`](#stylex_not_lowered) | StyleX 式を変換できない | 警告 |
| [`TAILWIND_IMPORTANT_NOT_LOWERED`](#tailwind_important_not_lowered) | Tailwind の重要度指定に未対応 | 警告 |
| [`TAILWIND_ORDER_AS_WRITTEN`](#tailwind_order_as_written) | 記述順にクラスを適用 | 警告 |
| [`TAILWIND_VARIANT_CANNOT_MATCH`](#tailwind_variant_cannot_match) | セレクターが要素に一致しない | 警告 |
| [`TAILWIND_VARIANT_NOT_SUPPORTED`](#tailwind_variant_not_supported) | 未対応の Tailwind バリアント | 警告 |
| [`UNREADABLE_ARBITRARY_VALUE`](#unreadable_arbitrary_value) | Tailwind の任意値を読み取れない | 警告 |
| [`UNSAFE_PROP_SPREAD_AFTER_STYLE`](#unsafe_prop_spread_after_style) | 後続のスプレッドがスタイルを上書きするおそれ | 警告 |
| [`VISITED_STYLE_IGNORED`](#visited_style_ignored) | ブラウザーが `visited:` のスタイルを無視 | 警告 |
| [`WEB_ONLY_PROPERTY_ON_NATIVE`](#web_only_property_on_native) | Native に対応するスタイルがない | エラー |

### `CHARACTER_WIDTH_ESTIMATED`

**ヒント** · Native

Native で文字幅を推定。

`max-w-prose` や `max-w-[60ch]` に使う `ch` はフォントの `0` の幅です。ビルド時には測れないので、CSS がグリフを取得できない場合と同じく文字サイズの半分とみなします。Web と 10～20% ほどずれることがあります。正確な幅には `px` や `rem` を使います。

発生例

```tsx
<View className="max-w-prose">x</View>
```

コンパイラの出力

> `65ch` is 455px on React Native. A `ch` is the width of the font's `0`, which the build cannot measure, so it is taken as half the font size (14px, React Native's own: no text size is set here). Write the width in `px` or `rem` to set it exactly.

### `CLASS_NAME_ASSEMBLED`

**警告** · Native

実行時にクラス名を組み立てている。

`` `bg-${color}-500` `` や `'p-' + size` のような名前は、同じ名前がプロジェクト内にリテラルで書かれている場合だけルールが生成されます。各値に完全なクラス名を対応させてください。

発生例

```tsx
<View className={`bg-${tone}-500`}>x</View>
```

コンパイラの出力

> ``bg-${tone}-500`` can't be resolved at build time, so it's resolved on device from the project-wide candidate map. Conditional utilities (`hover:`, `md:`, `pressed:`) can't be carried that way and will warn at runtime — write those as a static className so they compile to a real style variant. It assembles class names from pieces, so a name has a rule only when that exact name is written literally somewhere in the project; map each value to a whole class instead.

### `CLASS_NAME_PASSED_THROUGH`

**監査のみ** · Native

受け取ったクラスをそのまま転送。

`className={className}` のクラスは呼び出し側が指定します。呼び出し側で静的な文字列を書いた場所でコンパイルされます。

発生例

```tsx
<View className={className}>x</View>
```

コンパイラの出力

> `className` can't be resolved at build time, so it's resolved on device from the project-wide candidate map. Conditional utilities (`hover:`, `md:`, `pressed:`) can't be carried that way and will warn at runtime — write those as a static className so they compile to a real style variant. It is the component's own class prop passed on, so its classes compile where the caller writes them as a static string.

### `CLASS_NOT_DRAWN_ON_NATIVE`

**警告** · Native

Native で描画できないクラス。

`BottomSheet` の `handleClassName` など、Native バックエンドが変換しないパターンのクラス指定が実行時に破棄されます。変換対象のプリミティブでは `WEB_ONLY_PROPERTY_ON_NATIVE` などで報告します。Web では有効でパターン自体も動作するため警告です。タッチ画面で不要なカーソルやトランジションなどは報告しません。

発生例

```tsx
import { BottomSheet } from '@hozo/patterns'
export function C() { return <BottomSheet handleClassName="before:block" /> }
```

コンパイラの出力

> `before:block` in handleClassName on &lt;BottomSheet> is not drawn on React Native: `before:` styles a pseudo-element, which React Native does not have.

### `CLASS_NOT_IN_RUNTIME_MAP`

ビルド時にバンドラーが検出

実行時のクラスマップにないクラス。

端末のマップにないため適用できません。起動時の走査対象 `content` から外れたファイルや、その後に編集したファイルで起こります。マップを持つ `@hozo/metro` や `@hozo/vite` がビルド時に報告します。`@hozo/vite` は `content.include` が空の場合や `@tailwindcss/vite` が設定されている場合、別の CSS が適用されるため報告しません。走査から除外したファイルも対象外です。

### `DYNAMIC_CLASS_NAME_NOT_RESOLVED`

**警告** · Native

動的な `className` を解決できない。

式の一部を静的に分解できず、取り得る値も列挙できません。式は DOM に届きますが、CSS が生成されるのはビルド時に読み取れたクラスだけです。単純な転送とクラス名の組み立てには別のコードがあります。

発生例

```tsx
<View className={cls}>x</View>
```

コンパイラの出力

> `cls` can't be resolved at build time, so it's resolved on device from the project-wide candidate map. Conditional utilities (`hover:`, `md:`, `pressed:`) can't be carried that way and will warn at runtime — write those as a static className so they compile to a real style variant.

### `DYNAMIC_PROP_NOT_RESOLVED`

**警告** · Web

ビルド時に必要なプロパティの値が未確定。

通常は `disabled={busy}` のような式を三項演算子として残せます。ただし `multiline` のように `<textarea>` と `<input>` のどちらを出力するか決める値は、実行前に確定する必要があります。

発生例

```tsx
<TextInput aria-label="Note" multiline={many} />
```

コンパイラの出力

> `multiline` decides which element this becomes on Web — `<textarea>` or `<input>` — and its value isn't known until runtime, so the compiler cannot write one. It falls back to `<input>`. Render two elements, or make `multiline` a constant.

### `FLEX_DIRECTION_UNSAID`

**警告** · Web と Native

`flex` の方向が未指定。

Tailwind の `flex` は `display: flex` だけを指定します。通常の `<div>` が横並びなのは CSS の初期値によるものです。Hozo のコンテナは両環境で既に縦方向のフレックスコンテナです。`<View className="flex">` だけでは縦並びのままなので、意図する方向を明示してください。

発生例

```tsx
<View className="flex items-center">x</View>
```

コンパイラの出力

> `flex` here says nothing about direction, and this element is already a flex container: every Hozo box is one, laid out as a column, on the Web and on React Native alike. Tailwind's `flex` is only `display: flex` — the row it implies in a browser comes from CSS's default for a `<div>`, which this is not. Write `flex-row` for a horizontal layout, `flex-col` to say the column was meant, or drop `flex` entirely.

### `FOCUSABLE_DISABLED_UNSUPPORTED`

**警告** · Web と Native

無効な要素に `focusable` を指定。

ARIA APG にはフォーカスでき、無効と読み上げられ、操作すると理由を説明するパターンがあります。Android では `disabled` が `View.setEnabled(false)` に変換され、`focusable` にかかわらず入力フォーカスを受けられないため Hozo では対応していません。

発生例

```tsx
<Pressable role="button" aria-label="Go" disabled focusable onPress={go}>x</Pressable>
```

コンパイラの出力

> `focusable`/`tabIndex` cannot keep a disabled element in the keyboard focus order. React Native's disabled state removes keyboard focus on Android, and Hozo cannot yet separate that from the announcement. To let people reach the control and learn why it is unavailable, leave it enabled and answer in the handler instead.

### `HOZO_ATTRIBUTE_IS_PRIVATE`

**警告** · Web と Native

内部属性 `data-hozo-*` を参照している。

Hozo 内部の状態で、ソースのバイト位置から名前を決める属性もあります。公開されたバリアントで同じセレクターを生成できるので、そちらを使用してください。

発生例

```tsx
<View className="data-[hozo-disabled]:p-4">x</View>
```

コンパイラの出力

> `data-hozo-disabled` is Hozo's own state rather than an interface, and a release is free to stop emitting it. Use `disabled:`, which compiles to exactly this selector.

### `INVALID_SEMANTIC_NESTING`

**警告** · Web と Native

意味構造に合わない入れ子。

例えば Paragraph 内の Section のように、変換先の HTML 要素に含められない子要素が静的に判明しています。

発生例

```tsx
<Paragraph><Section>x</Section></Paragraph>
```

コンパイラの出力

> `Paragraph` cannot directly contain `Section` in semantic HTML. Move or wrap that child so the generated document structure remains valid.

### `LOW_CONTRAST_TEXT_ON_SURFACE`

**警告** · Web と Native

文字と背景のコントラストが 3:1 未満。

大きな文字でも不足する比率です。リテラルの文字列と既知の前景色、自身または祖先の不透明な背景色を、`--dark` トークンや `dark:` の上書きを含む両配色で検査します。未知のスタイル、透過、効果、操作状態の分岐、動的な文字列は合格を意味しません。色の差を広げてください。通常文字の 4.5:1 は検査せず、WCAG 適合を保証するものでもありません。

発生例

```tsx
<Text className="bg-white text-white">Unreadable</Text>
```

コンパイラの出力

> The explicit text colour `#fff` on `#fff` has contrast 1.000:1, below the 3:1 minimum even for large text. Choose a more contrasting pair. Inherited, dynamic and normal-text 4.5:1 requirements are not assessed.

### `MOTION_IGNORES_REDUCED_MOTION`

**ヒント** · Web と Native

動きを減らす設定が考慮されていない。

`starting:translate-y-4` や `data-[state=closed]:translate-y-4` で出入りの動きを指定しています。両環境で指定どおり動作するためヒントとして示します。`motion-safe:` や `motion-reduce:` で設定に合わせてください。

発生例

```tsx
<View className="transition starting:translate-y-4">x</View>
```

コンパイラの出力

> This element moves as it enters or leaves (`starting:` or `data-[state=closed]:` with a translate, rotate, scale or skew), and nothing on it asks about reduced motion, so it plays for everyone, as Tailwind's does on the Web. To leave the movement out for people who have asked their device for less motion, write those classes as `motion-safe:starting:...` and `motion-safe:data-[state=closed]:...`, which work on the Web and on React Native. A fade on its own (`starting:opacity-0`) is not motion and needs nothing.

### `NOT_WIRED_ON_NATIVE`

**エラー** · Native

Native 向けの変換が未実装。

React Native で表現可能でも Hozo がまだ対応していないため、Native の出力から省きます。例えば `contrast-less:` は Web で有効です。環境に同等の機能がない `WEB_ONLY_PROPERTY_ON_NATIVE` と区別します。

発生例

```tsx
<View className="contrast-less:p-4">x</View>
```

コンパイラの出力

> `contrast-less:` has no React Native equivalent, so the style is not applied there. On Web the same class works from a media query.

### `NOT_WIRED_ON_WEB`

**警告** · Web

Web 向けの変換が未対応。

`NOT_WIRED_ON_NATIVE` の逆です。ブラウザーで取得できない React Native のアクセシビリティ設定を使うバリアントや、`tail` 以外の `ellipsizeMode`、用意された規則の範囲外の `numberOfLines` など CSS で再現できない `Text` の指定が該当します。

発生例

```tsx
<View className="bold-text:p-4">x</View>
```

コンパイラの出力

> `bold-text:` reports an iOS setting, and CSS has no query for it, so the style is not applied on Web. On React Native the same class works. A `prefers-contrast` or a larger type scale is the nearest thing the Web can be asked.

### `PROP_COLLIDES_WITH_PLATFORM_NAME`

**警告** · Web

変換後にプロパティ名が衝突。

例えば Web で `onPress` は `onClick` になります。両方を指定するとプラットフォームの名前で明示した `onClick` が優先され、もう一方が破棄されることを報告します。

発生例

```tsx
import { Svg } from '@hozo/svg'
export function C() { return <Svg><Svg.Rect onClick={f} onPress={g} /></Svg> }
```

コンパイラの出力

> `onPress` compiles to `onClick` on Web and this element already has one, so the `onPress` handler is not used. Keep whichever you meant.

### `PROP_HAS_NO_NATIVE_EQUIVALENT`

**警告** · Native

対応する Native プロパティがない。

スタイルの `WEB_ONLY_PROPERTY_ON_NATIVE` と違い、動作の差が見えにくい指定です。`<Button href download>` は Web でファイルを保存します。React Native の標準 API は `Linking` と `Share` で、ファイルの保存には `expo-file-system` や `react-native-blob-util` などが必要です。Hozo はリンクを開いて OS に任せるため Android ではダウンロード、iOS ではビューアー表示になります。`target`、`rel`、`external` はどのみちアプリを離れるため対象外です。

発生例

```tsx
<Button href="https://example.com/report.pdf" download>Get</Button>
```

コンパイラの出力

> `download` has no equivalent on React Native: the platform has no download at all, so this link opens and the operating system decides — a download on Android, a viewer on iOS. Fetch the file with a file-system library and hand it to `Share` if it has to be saved.

### `ROLE_HAS_NO_WEB_EQUIVALENT`

**警告** · Web

Web に対応するロールがない。

`drawerlayout`、`viewgroup`、`pager`、`keyboardkey` など React Native 固有の名前には ARIA の対応語がありません。意図と違う読み上げを避けるため、属性を除外して名前を報告します。

発生例

```tsx
<View role="drawerlayout">x</View>
```

コンパイラの出力

> `drawerlayout` is not a role ARIA defines, so nothing is emitted here and the element is announced as whatever its tag says. React Native has its own role vocabulary with names like this one; the two overlap for most roles and not for this.

### `STYLEX_NOT_LOWERED`

**警告** · Web と Native

StyleX 式を変換できない。

意味を変えずに静的に変換できる範囲を超えています。公式の StyleX コンパイラで処理できるよう原文を保持します。Native では空のスタイルオブジェクトにせず、未対応箇所を明示します。

発生例

```tsx
import * as stylex from '@stylexjs/stylex'
import { View } from '@hozo/core'
const styles = stylex.create({ root: { transform: 'translateX(calc(100% - 2px))' } })
export function C() { return <View {...stylex.props(styles.root)} /> }
```

コンパイラの出力

> StyleX property `transform` or its value is not in Hozo's typed universal subset yet.

### `TAILWIND_IMPORTANT_NOT_LOWERED`

**警告** · Web と Native

Tailwind の重要度指定に未対応。

重要度付きのユーティリティを認識しましたが、カスケードの優先順位を再現する機能が有効になっていません。

発生例

```tsx
<View className="p-2!">x</View>
```

コンパイラの出力

> `p-2!` in className: Tailwind important utilities are not lowered by Hozo yet. Removing `!` would lose their precedence; the shared static/fallback ordering implementation is still in progress.

### `TAILWIND_ORDER_AS_WRITTEN`

**警告** · Web と Native

記述順にクラスを適用。

同じ条件で同じプロパティを書くクラスが重なり、Tailwind のスタイルシート順とは異なり後に書いたものが優先されます。通常は Tailwind 順ですが、任意値や独自 CSS など順位を決められないクラスの前後では、互いに独立と証明できない指定の記述順を保ちます。

発生例

```tsx
<View className="p-4 columns-(--layout) p-2">x</View>
```

コンパイラの出力

> `p-4` and `p-2` in className set the same property under the same condition. `p-2` applies because it is written last; Tailwind's stylesheet order would apply `p-4`. Hozo orders a class list as Tailwind does, except around a class it cannot rank (an arbitrary value, or a class the project's own CSS defines). Remove the class that should not apply.

### `TAILWIND_VARIANT_CANNOT_MATCH`

**警告** · Web と Native

セレクターが要素に一致しない。

バリアントは実装済みで CSS も生成されますが、`<div>` に対する `required:` のように対象の要素が条件を満たせません。`TAILWIND_VARIANT_NOT_SUPPORTED` と区別します。

発生例

```tsx
<View className="required:p-4">x</View>
```

コンパイラの出力

> `required:` compiles to `:required`, which matches a form control. This is a &lt;div>, so the rule is generated and can never apply. Hozo's `TextInput` is a real `<input>`; nothing else is.

### `TAILWIND_VARIANT_NOT_SUPPORTED`

**警告** · Web と Native

未対応の Tailwind バリアント。

Tailwind 公式の一覧を基に判定します。独自の `my-card` と未対応の `group-hover:bg-blue-500` はどちらも出力に残りますが、Tailwind の機能を期待できる後者だけを報告します。

発生例

```tsx
<View className="aria-[sort=ascending]:p-4">x</View>
```

コンパイラの出力

> `aria:` is a Tailwind variant Hozo does not compile yet, so `aria-[sort=ascending]:p-4` produces no style. The class is still on the element, so it will work if the project runs its own Tailwind build over it.

### `UNREADABLE_ARBITRARY_VALUE`

**警告** · Web と Native

Tailwind の任意値を読み取れない。

角括弧や `(--var)` の構文を認識しても内容を解析できません。独自 CSS と区別できるため報告します。以前は文字サイズの `text-[14px]` が `color: var(--hozo-color-[14px])` として扱われたり、`w-[32px]` が黙って消えたりしていました。

発生例

```tsx
<View className="unknown-prefix-[2rem]">x</View>
```

コンパイラの出力

> `unknown-prefix-[2rem]` uses Tailwind's arbitrary syntax and Hozo couldn't read it, so no style is generated for it. The class still reaches the DOM, so a hand-written rule for it will still apply.

### `UNSAFE_PROP_SPREAD_AFTER_STYLE`

**警告** · Web と Native

後続のスプレッドがスタイルを上書きするおそれ。

静的な className や style の後にプロパティの展開があります。実行時に上書きされる可能性があるため、そのノードの className のコンパイルを見送ります。Native で 2 つの展開の間にプロパティがあり、後続のスタイルを合成できない場合も対象です。

発生例

```tsx
<View className="p-4" {...rest}>x</View>
```

コンパイラの出力

> Prop spread appears after className and may override Hozo's compiled styles at runtime. Move the spread before className.

### `VISITED_STYLE_IGNORED`

**警告** · Web と Native

ブラウザーが `visited:` のスタイルを無視。

バリアントはコンパイルされセレクターも一致しますが、閲覧履歴の漏えいを防ぐためブラウザーは `:visited` に一部の色指定だけを許可します。未対応や要素の不一致とは異なるため、許可された別のユーティリティを使います。

発生例

```tsx
<Link href="/a" className="visited:p-4">x</Link>
```

コンパイラの出力

> `visited:p-4` styles something the browser will discard. A page that could see a `:visited` style could read the user's history, so engines apply only `color`, `background-color`, the border and outline colours, `text-decoration-color`, `caret-color`, `fill` and `stroke` there — and paint even those fully opaque. The CSS is emitted to match Tailwind; nothing will apply.

### `WEB_ONLY_PROPERTY_ON_NATIVE`

**エラー** · Native

Native に対応するスタイルがない。

React Native のレイアウトエンジン Yoga の `display` は Flex、None、Contents のみです。Hozo は `block` と `inline-flex` を近いレイアウトに変換します。Yoga にグリッド実装はなくスタイルオブジェクトには指定できません。コンテナと子を一緒に解析し、Hozo の計算処理に変換できる範囲に限り対応します。

発生例

```tsx
<View className="inline-block">x</View>
```

コンパイラの出力

> `display: inline-block`: React Native's layout engine supports only flex, none and contents — this utility is Web-only.
