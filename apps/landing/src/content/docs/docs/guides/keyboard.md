---
title: "Keeping a field above the keyboard"
description: "What the on-screen keyboard covers on iOS and Android, what Hozo moves for you, and what a page of yours has to do."
sidebar:
  order: 4.9
---

On iOS and Android the keyboard is drawn over your app. A field near the bottom
of a page stays where it is, behind the keyboard, unless something moves it.

| Where the field is | What to do |
| --- | --- |
| In a `Dialog`, `AlertDialog`, `BottomSheet` or `Drawer` | Nothing. The panel makes room by itself |
| In a page | Put the page in `KeyboardAvoidingView` |
| In a page that scrolls | Put the `ScrollView` in `KeyboardAvoidingView` |

A `ScrollView` alone is not enough: the field stayed behind the keyboard on both
platforms.

## Make room in a page

`KeyboardAvoidingView` comes from React Native, so it goes in a file only React
Native loads:

```tsx
// keyboard-page.native.tsx
import type { ReactNode } from 'react'
import { KeyboardAvoidingView } from 'react-native'

export function KeyboardPage({ children, top = 0 }: { children: ReactNode; top?: number }) {
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  )
}
```

The Web gets a file with the same name and a plain `View`:

```tsx
// keyboard-page.tsx
import { View } from '@hozo/core'
import type { ReactNode } from 'react'

export function KeyboardPage({ children }: { children: ReactNode; top?: number }) {
  return <View className="flex-1">{children}</View>
}
```

If your app is for iOS and Android only, the first file is all you need.

## A form that scrolls

```tsx
<KeyboardPage>
  <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
    <SignUpForm />
  </ScrollView>
</KeyboardPage>
```

The field being typed in is scrolled to just above the keyboard. What comes
after it, such as the button, is reached by scrolling.

`keyboardShouldPersistTaps="handled"` lets the first tap on a button press it.
Without it, that tap only closes the keyboard.

Leave out `automaticallyAdjustKeyboardInsets`. It does nothing on Android, and on
iOS it adds a second space to the one `KeyboardAvoidingView` makes.

## Under a navigation header

`KeyboardAvoidingView` knows where it is in its parent, not on the screen. When a
navigator draws a header above your page, pass how far down the screen the page
starts, status bar included:

```tsx
<KeyboardPage top={headerHeight}>…</KeyboardPage>
```

That number is `useHeaderHeight()`, from `@react-navigation/elements` in React
Navigation and from `expo-router/react-navigation` in Expo Router 58. Too small a
number leaves the bottom of the page covered by the difference, and too large a
number leaves a gap above the keyboard. A header you draw yourself, beside
`KeyboardPage` in the same parent, needs no `top`.

## In a sheet or a drawer

`BottomSheet` and `Drawer` stand above the keyboard, but do not scroll by
themselves. When the content may not fit in what is left, put a `ScrollView` in
the panel. The [`Dialog`](../../components/dialog/) from `@hozo/ui` scrolls
already.

## What was measured

A field with a button under it, near the bottom of the screen, with the keyboard
up. The numbers are how many points of each ended up behind the keyboard. Both
are 48 tall, so 48 or more is all of it.

| Case | iOS field | iOS button | Android field | Android button |
| --- | --- | --- | --- | --- |
| A page | 216 | 276 | 216 | 276 |
| A page in `KeyboardAvoidingView` | 0 | 0 | 0 | 0 |
| A `ScrollView` | 160 | 220 | 160 | 220 |
| A `ScrollView` in `KeyboardAvoidingView` | 2 | 62 | 0 | 60 |
| `BottomSheet`, `Drawer` or a tall `Dialog` | 0 | 0 | 0 | 0 |

The 2 points are the field's lower border. The button in that row is reached by
scrolling.

This was React Native 0.89 on an iPhone 16 Simulator with iOS 18.5 and an
emulator with Android 16, where apps draw edge to edge. A real phone, landscape
and older versions of Android were not measured.

## More

- [Building a form](../forms/): labels, errors and submitting.
- [BottomSheet](../../components/bottom-sheet/),
  [Dialog](../../components/dialog/) and [Drawer](../../components/drawer/).
