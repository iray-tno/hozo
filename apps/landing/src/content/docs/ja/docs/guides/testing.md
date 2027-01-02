---
title: "コンポーネントのテスト"
description: "Web では Vitest を使って jsdom と実際のブラウザで、React Native では Jest を使って Hozo のコンポーネントをテストします。"
sidebar:
  order: 6.5
---

Hozo のコンポーネントも、ほかの React コンポーネントと同じようにテストできます。ロールと名前で対象を探し、実際に操作して、利用者が気付く変化を確認しましょう。Hozo は Web と React Native で同じコントロールに同じロールと名前を付けます。テストを通じて、どちらかが抜けていることにも気付けます。

以下のテストでは、このコンポーネントを使います。

```tsx title="src/ContactForm.tsx"
import { View } from '@hozo/core'
import { Button, Field, Form, Input, useFormSubmit } from '@hozo/ui'
import { useState } from 'react'

function SendButton() {
  return <Button onPress={useFormSubmit()}>Send</Button>
}

export function ContactForm({ onSend }: { onSend: (email: string) => void }) {
  const [email, setEmail] = useState('')
  const [tried, setTried] = useState(false)
  const error = email.includes('@') ? undefined : 'Enter an email address.'

  function submit() {
    setTried(true)
    if (!error) onSend(email)
  }

  return (
    <View className="w-80 p-8">
      <Form accessibilityLabel="Contact" onSubmit={submit}>
        <Field label="Email" error={tried ? error : undefined}>
          {(control) => (
            <Input
              {...control}
              value={email}
              onChangeText={setEmail}
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
            />
          )}
        </Field>
        <SendButton />
      </Form>
    </View>
  )
}
```

## Web で Vitest を使う

Vitest は Vite を通してファイルを処理するため、アプリと同じように `hozo()` プラグインがコンパイルします。

```sh
npm install -D vitest jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom
```

`vite.config.ts` と同じプラグインを同じ順序で Vitest に設定します。

```ts title="vitest.config.ts"
import { hozo } from '@hozo/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [hozo({ css: 'src/theme.css' }), react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.tsx'],
    exclude: ['src/**/*.browser.test.tsx'],
    setupFiles: 'src/test-setup.ts',
  },
})
```

```ts title="src/test-setup.ts"
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)
```

次のテストを書き、`npx vitest` で実行します。

```tsx title="src/ContactForm.test.tsx"
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ContactForm } from './ContactForm'

test('says what is wrong, then sends', async () => {
  const onSend = vi.fn()
  render(<ContactForm onSend={onSend} />)
  const email = screen.getByRole('textbox', { name: 'Email' })
  const send = screen.getByRole('button', { name: 'Send' })

  await userEvent.click(send)
  expect(email).toBeInvalid()
  expect(email).toHaveAccessibleDescription('Enter an email address.')
  expect(email).toHaveFocus()
  expect(onSend).not.toHaveBeenCalled()

  await userEvent.type(email, 'ada@example.com')
  await userEvent.click(send)
  expect(onSend).toHaveBeenCalledWith('ada@example.com')
})
```

## テストで確認すること

- **`getByRole` でロールと名前を指定して探します。** テストで名前を指定してボタンが見つからなければ、スクリーンリーダーの利用者も同じ問題に直面します。
- **クラス名の検査やマークアップのスナップショットは避けます。** Hozo は記述したクラスを自動生成した短いクラス名に置き換えます。この名前はスタイルを変更すると変わります。
- **サイズや色はブラウザで確認します。** jsdom はレイアウトを計算せず、Vitest も jsdom にスタイルシートを読み込みません。

## 実際のブラウザでテストする

レイアウト、色、スクロール、実際のキー入力を確認するには、Vitest からブラウザを起動します。

```sh
npm install -D @vitest/browser-playwright vitest-browser-react playwright
```

```ts title="vitest.browser.config.ts"
import { hozo } from '@hozo/vite'
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [hozo({ css: 'src/theme.css' }), react()],
  test: {
    include: ['src/**/*.browser.test.tsx'],
    browser: {
      enabled: true,
      headless: true,
      // The Chrome that is installed. Without this line, Playwright's own.
      provider: playwright({ launchOptions: { channel: 'chrome' } }),
      instances: [{ browser: 'chromium' }],
    },
  },
})
```

```tsx title="src/ContactForm.browser.test.tsx"
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { ContactForm } from './ContactForm'

test('the field fills the form', async () => {
  const screen = await render(<ContactForm onSend={() => {}} />)
  const form = screen.getByRole('form', { name: 'Contact' })
  const email = screen.getByRole('textbox', { name: 'Email' })

  // `w-80` with `p-8` on both sides leaves 256 pixels.
  await expect.element(form).toHaveStyle({ width: '256px' })
  await expect.element(email).toHaveStyle({ width: '256px' })
})
```

`npx vitest --config vitest.browser.config.ts` で実行します。ブラウザでのテストは時間がかかるので、jsdom では確認できない項目に絞りましょう。

## React Native で Jest を使う

React Native 標準の Jest プリセットと React Native Testing Library を使います。

```sh
npm install -D jest @react-native/jest-preset @testing-library/react-native test-renderer
```

Hozo のパッケージは ES モジュールなので、これらも Jest の変換対象に加えます。

```js title="jest.config.js"
module.exports = {
  preset: '@react-native/jest-preset',
  transformIgnorePatterns: ['node_modules/(?!(@react-native|react-native|@hozo)/)'],
}
```

```tsx title="src/ContactForm.test.tsx"
import { render, screen, userEvent } from '@testing-library/react-native'
import { ContactForm } from './ContactForm'

test('says what is wrong, then sends', async () => {
  const onSend = jest.fn()
  await render(<ContactForm onSend={onSend} />)

  await userEvent.press(screen.getByRole('button', { name: 'Send' }))
  expect(screen.getByText('Enter an email address.')).toBeOnTheScreen()
  expect(onSend).not.toHaveBeenCalled()

  await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
  await userEvent.press(screen.getByRole('button', { name: 'Send' }))
  expect(onSend).toHaveBeenCalledWith('ada@example.com')
})
```

### Expo を使う場合

`npx expo install jest-expo jest` で Expo 用のプリセットをインストールし、次の設定を使ってください。テストのコードはそのまま使えます。

```js title="jest.config.js"
const { transformIgnorePatterns } = require('jest-expo/jest-preset')

module.exports = {
  preset: 'jest-expo',
  // Hozo's packages are ES modules, so Jest transforms them, as it does Expo's.
  transformIgnorePatterns: transformIgnorePatterns.map((pattern) =>
    pattern.replace('(?!', '(?!@hozo|'),
  ),
}
```

[Expo テンプレート](https://github.com/iray-tno/hozo/tree/main/templates/expo)には、このコンポーネントとテスト、設定が含まれています。

### Jest では確認できないこと

**Jest は Metro を実行しないため、Hozo によるコンパイルは行われません。** コンポーネントのロールや名前は取得でき、ボタンを押す操作もできますが、`className` はスタイルに変換されません。Jest で動作をテストし、表示はシミュレーターや実機で確認してください。

## 関連ページ

- [フォームの作り方](../forms/)では、エラーとフォーカスの動作を説明します。
- [ビルド、CI、エージェントで診断を活用する](../diagnostics/)では、アプリを実行せずに検出できる問題でビルドを止める方法を紹介します。
- [このページの Web 版のコード](https://github.com/iray-tno/hozo/tree/main/examples/testing-demo)は、実行可能なプロジェクトとして公開しています。
