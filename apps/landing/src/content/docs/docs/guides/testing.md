---
title: "Testing"
description: "Test Hozo components with Vitest, in jsdom and in a real browser, and with Jest on React Native."
sidebar:
  order: 6.5
---

Test a Hozo component as you would any React component: find it by its role and
name, use it, and check what a person would notice. Hozo gives a control the
same role and name on the Web and on React Native, so these tests also show
when one is missing.

This is the component the tests below use:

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

## On the Web, with Vitest

Vitest runs your files through Vite, so the `hozo()` plugin compiles them as it
does in your app.

```sh
npm install -D vitest jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom
```

Give Vitest the same plugins, in the same order, as your `vite.config.ts`:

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

Then write the test, and run it with `npx vitest`:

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

## What to check, and what not to

- **Look for roles and names,** with `getByRole`. A test that cannot find a
  button by its name has found a problem a screen reader would have too.
- **Do not check class names or take snapshots of the markup.** Hozo replaces
  the classes you wrote with short generated ones, and they change when your
  styles do.
- **Do not check sizes or colours here.** jsdom does no layout, and Vitest does
  not load the stylesheet into it. Use a browser for those.

## In a real browser

For layout, colours, scrolling and real key presses, let Vitest open a browser.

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

Run it with `npx vitest --config vitest.browser.config.ts`. These tests are
slower, so keep them for what jsdom cannot tell you.

## On React Native, with Jest

Use React Native's own Jest preset and React Native Testing Library:

```sh
npm install -D jest @react-native/jest-preset @testing-library/react-native test-renderer
```

Hozo's packages are ES modules, so tell Jest to transform them too:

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

### With Expo

Install Expo's preset instead, with `npx expo install jest-expo jest`, and use
this config. The test stays the same.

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

The [Expo template](https://github.com/iray-tno/hozo/tree/main/templates/expo)
comes with this component, its test and this config.

### What Jest does not see

**Jest does not run Metro, so Hozo does not compile these files.** The
components still work, with their roles, names and presses, but `className` is
not turned into styles. Test what the component does here, and look at the
result on a simulator or a device.

## See also

- [Building a form](../forms/), for how errors and focus work.
- [Diagnostics in builds, CI and agents](../diagnostics/), to stop a build on
  what Hozo can find without running anything.
- The [Web code on this page](https://github.com/iray-tno/hozo/tree/main/examples/testing-demo),
  as a project you can run.
