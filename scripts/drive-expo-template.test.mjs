import assert from 'node:assert/strict'
import test from 'node:test'

import { androidNodes, iosNodes } from './drive-expo-template.mjs'

test('an Android node is found by its text or its description, at its centre', () => {
  const xml =
    '<hierarchy><node text="" content-desc="Send" class="android.widget.Button" bounds="[10,20][110,60]" /><node text="ada@example.com" content-desc="" class="android.widget.EditText" bounds="[0,0][40,20]" /></hierarchy>'
  assert.deepEqual(androidNodes(xml), [
    { labels: ['Send'], kind: 'android.widget.Button', x: 60, y: 40 },
    { labels: ['ada@example.com'], kind: 'android.widget.EditText', x: 20, y: 10 },
  ])
})

test('an iOS node is found inside the ones that hold it', () => {
  const frame = { x: 10, y: 20, width: 100, height: 40 }
  const tree = [
    {
      type: 'Application',
      AXLabel: 'App',
      frame,
      children: [{ type: 'TextField', AXLabel: 'Email', AXValue: 'ada@example.com', frame }],
    },
  ]
  assert.deepEqual(iosNodes(JSON.stringify(tree)).at(-1), {
    labels: ['Email', 'ada@example.com'],
    kind: 'TextField',
    x: 60,
    y: 40,
  })
})
