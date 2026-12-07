import assert from 'node:assert/strict'
import test from 'node:test'

import hozoNitroUiPlugin, { transformForNitroUi } from './index.ts'

const source = `import { Button, Text, View } from '@hozo/core'

export function Save({ onSave }: { onSave: () => void }) {
  return (
    <View className="p-4 grid">
      <Button onPress={onSave} accessibilityLabel="Save">
        <Text className="text-white">Save</Text>
      </Button>
    </View>
  )
}
`

test('lowers to nitro-ui-renderer hosts and drops the @hozo/core import', () => {
  const { code } = transformForNitroUi(source)
  assert.match(
    code,
    /^import \{ useMemo \} from 'react'\nimport \{ TapGestureRecognizer, Text, View \} from 'nitro-ui-renderer'\n/,
  )
  assert.doesNotMatch(code, /@hozo\/core/)
  assert.doesNotMatch(code, /aria-|role=/)
})

test('emits the proposed accessibility API only when asked', () => {
  const { code } = transformForNitroUi(source, { accessibility: 'proposed' })
  assert.match(code, /role="button" accessible aria-label=\{"Save"\}/)
})

test('reports each diagnostic as a bundler warning with file and line', () => {
  const warnings: string[] = []
  const plugin = hozoNitroUiPlugin({ root: '.', platform: 'android', mode: 'development' })
  const result = plugin.transform.call(
    { warn: (m: string) => warnings.push(m) },
    source,
    '/app/src/Save.tsx',
  )
  assert.ok(result)
  assert.ok(
    warnings.some(
      (w) => w.startsWith('/app/src/Save.tsx:5:') && w.includes('WEB_ONLY_PROPERTY_ON_NATIVE'),
    ),
    warnings.join('\n'),
  )
  assert.ok(
    warnings.some(
      (w) => w.startsWith('/app/src/Save.tsx:6:') && w.includes('A11Y_NAME_NOT_FORWARDED'),
    ),
    warnings.join('\n'),
  )
})

test('leaves a file that does not use @hozo/core alone', () => {
  const plugin = hozoNitroUiPlugin({ root: '.', mode: 'production' })
  assert.equal(plugin.transform.call(undefined, 'export const a = 1', '/app/a.tsx'), null)
  assert.equal(plugin.transform.call(undefined, source, '/app/a.ts'), null)
})

test('stops on the first error when failOnError is set', () => {
  assert.throws(
    () => transformForNitroUi(source, { failOnError: true }),
    /WEB_ONLY_PROPERTY_ON_NATIVE/,
  )
})
