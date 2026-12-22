// Every example A2UI ships for its Basic Catalog, on the Web and on Native.
// This is what "an agent written for the Basic Catalog works" is measured by.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import React, { act } from 'react'
import { create } from 'react-test-renderer'
import { SURFACE_ID } from '../src/fixtures.ts'
import { buildNativeCatalogHarness } from './native-harness.mjs'
import { serveBuiltApp } from './web-harness.mjs'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

/** The app draws one surface, so each example's takes its name. */
const examples = (version) =>
  readFileSync(new URL(`../official-examples/${version}.jsonl`, import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line, (key, value) => (key === 'surfaceId' ? SURFACE_ID : value)))

// It shows how to add components of your own, so its catalog has more than the Basic one.
const BEYOND_THE_CATALOG = new Set(['native-grid.json'])

let harness
let app

before(async () => {
  harness = await buildNativeCatalogHarness()
  app = await serveBuiltApp()
})
after(() => app?.close())

for (const [version, count] of [
  ['v1_0', 43],
  ['v0_9_1', 43],
]) {
  const drawable = examples(version).filter(({ file }) => !BEYOND_THE_CATALOG.has(file))

  test(`${version}: every official example draws on the Web, on a phone's width`, async () => {
    assert.equal(drawable.length, count)
    if (!app) return
    const page = await app.open(390)
    const problems = []
    page.on('pageerror', (error) => problems.push(error.message))
    const wrong = []
    try {
      for (const { file, messages } of drawable) {
        const errors = await page.evaluate((m) => window.__a2uiSpike.load(m), messages)
        const { text, sideways } = await page.evaluate(
          () =>
            new Promise((resolve) => {
              requestAnimationFrame(() =>
                resolve({
                  text: document.body.innerText.trim(),
                  sideways: document.documentElement.scrollWidth - window.innerWidth,
                }),
              )
            }),
        )
        if (errors.length || problems.length || !text || sideways > 0)
          wrong.push({ file, errors, problems: problems.splice(0), text, sideways })
      }
    } finally {
      await page.close()
    }
    assert.deepEqual(wrong, [])
  })

  test(`${version}: every official example draws on Native`, async () => {
    const wrong = []
    for (const { file, messages } of drawable) {
      for (const media of [undefined, harness.a2uiBasicMedia]) {
        const store = createA2uiStore({ catalogs: harness.createA2uiBasicCatalogs({ media }) })
        const errors = [...store.processMessages(messages)]
        let tree
        await act(async () => {
          tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
        })
        const texts = tree.root.findAllByType('NativeText').length
        if (errors.length || texts === 0) wrong.push({ file, errors, texts })
        await act(async () => tree.unmount())
      }
    }
    assert.deepEqual(wrong, [])
  })
}
