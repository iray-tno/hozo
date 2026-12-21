import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCompiler } from './index.ts'

const compiler = createCompiler()

for (const native of [false, true]) {
  test(`checks visible labels against accessible names on ${native ? 'Native' : 'Web'}`, () => {
    const check = (jsx: string) => {
      const code = `import { Button, Pressable, Text, Link } from '@hozo/core'
        const C = () => ${jsx}`
      const result = native ? compiler.compileNative(code) : compiler.compile(code)
      return result.flatMap((entry) =>
        entry.diagnostics.filter((d) => d.code === 'A11Y_LABEL_NOT_IN_NAME'),
      )
    }

    for (const jsx of [
      '<Button accessibilityLabel="送信">保存</Button>',
      '<Pressable role="button" aria-label={"Send"}><Text>Save</Text></Pressable>',
      '<Link href="https://example.com" accessibilityLabel="Documentation">Docs</Link>',
    ]) {
      assert.equal(check(jsx).length, 1, jsx)
    }

    for (const jsx of [
      '<Button aria-label="下書きを保存">保存</Button>',
      '<Button aria-label="Save changes now">SAVE   changes…</Button>',
      '<Button aria-label="Rock &amp; roll">Rock &amp; roll</Button>',
      '<Button aria-label="Close">×</Button>',
      '<Button accessibilityLabel="Bold">B</Button>',
      '<Button aria-label="">Save</Button>',
      '<Button aria-label={name}>Save</Button>',
      '<Button aria-label="Send">{text}</Button>',
      '<Button aria-label="Send" aria-labelledby="caption">Save</Button>',
      '<Button accessibilityLabel="Send" {...props}>Save</Button>',
      '<Button aria-label="Send"><Text aria-hidden>Save</Text></Button>',
      '<Button aria-label="Send"><Icon />Save</Button>',
      '<Button role={kind} aria-label="Send">Save</Button>',
    ]) {
      assert.deepEqual(check(jsx), [], jsx)
    }
  })
}
