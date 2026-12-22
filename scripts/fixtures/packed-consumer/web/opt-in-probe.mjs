import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  A2uiSurface,
  consumeA2uiStream,
  createA2uiStore,
  defineA2uiCatalog,
  defineA2uiComponent,
} from '@hozo/a2ui'
import { A2UI_BASIC_CATALOG_ID, a2uiBasicSchemaCatalog } from '@hozo/a2ui/basic/schemas'
import {
  exportCatalogJsonSchema,
  HOZO_A2UI_CATALOG_ID,
  hozoUiSchemaCatalog,
} from '@hozo/a2ui/schemas'
import { Video, VideoControls } from '@hozo/media'
import { Audio, AudioControls } from '@hozo/media/audio'
import { MediaCaptionSelector, MediaCaptions, useWebVTTCaptions } from '@hozo/media/captions'
import { useMediaSeek } from '@hozo/media/seek'
import { resolveMediaURI, useMediaSource } from '@hozo/media/source'
import { parsePlainTextWebVTT } from '@hozo/media/webvtt'
import { WebView } from '@hozo/webview'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const require = createRequire(import.meta.url)
for (const entry of [
  '@hozo/a2ui',
  '@hozo/a2ui/schemas',
  '@hozo/a2ui/catalog',
  '@hozo/a2ui/basic',
  '@hozo/a2ui/basic/media',
  '@hozo/a2ui/basic/schemas',
  '@hozo/media',
  '@hozo/media/audio',
  '@hozo/media/captions',
  '@hozo/media/seek',
  '@hozo/media/source',
  '@hozo/media/source/expo',
  '@hozo/media/webvtt',
  '@hozo/webview',
]) {
  const resolved = realpathSync(fileURLToPath(import.meta.resolve(entry)))
  assert.ok(resolved.startsWith(`${process.cwd()}${path.sep}node_modules${path.sep}`), resolved)
}
for (const companion of [
  VideoControls,
  AudioControls,
  MediaCaptions,
  MediaCaptionSelector,
  useWebVTTCaptions,
  useMediaSeek,
  resolveMediaURI,
  useMediaSource,
  parsePlainTextWebVTT,
])
  assert.equal(typeof companion, 'function')

// SSR does not fetch these sources. This checks the Web exports and hooks,
// not playback, frame decoding, an embedded page or a Native media engine.
// /source/expo is only resolved above, not imported: explicitly opting into
// that adapter requires expo-asset, unlike every ordinary Web media entry.
const video = renderToStaticMarkup(
  createElement(Video, {
    src: 'https://example.invalid/video.mp4',
    accessibilityLabel: 'Product video',
  }),
)
assert.match(video, /<video\b/)
assert.match(video, /aria-label="Product video"/)
const audio = renderToStaticMarkup(
  createElement(Audio, {
    src: 'https://example.invalid/audio.wav',
    accessibilityLabel: 'Product audio',
  }),
)
assert.match(audio, /<audio\b/)
assert.match(audio, /aria-label="Product audio"/)
const frame = renderToStaticMarkup(
  createElement(WebView, {
    srcDoc: '<p>Embedded content</p>',
    title: 'Product details',
  }),
)
assert.match(frame, /<iframe\b/)
assert.match(frame, /title="Product details"/)

const schemaDoc = exportCatalogJsonSchema(hozoUiSchemaCatalog)
assert.equal(schemaDoc.catalogId, HOZO_A2UI_CATALOG_ID)
// Count from the catalog itself: a number written here went stale when #2838
// added four components, and the check is that the export covers every entry.
assert.ok(hozoUiSchemaCatalog.components.size > 0)
assert.equal(Object.keys(schemaDoc.components).length, hozoUiSchemaCatalog.components.size)
for (const schema of Object.values(schemaDoc.components)) {
  assert.equal(schema.additionalProperties, false)
  assert.equal(schema.properties.className, undefined)
}

const basicDoc = exportCatalogJsonSchema(a2uiBasicSchemaCatalog)
assert.equal(basicDoc.catalogId, A2UI_BASIC_CATALOG_ID)
assert.equal(Object.keys(basicDoc.components).length, 18)
assert.equal(Object.keys(basicDoc.functions).length, 14)

const ssrCatalog = defineA2uiCatalog({
  id: HOZO_A2UI_CATALOG_ID,
  components: [
    defineA2uiComponent({
      name: 'Text',
      schema: hozoUiSchemaCatalog.components.get('Text').schema,
      presenter: ({ props }) => createElement('p', null, String(props.text ?? '')),
    }),
  ],
})
const a2uiStore = createA2uiStore({ catalogs: [ssrCatalog] })
async function* a2uiJsonl() {
  yield `${JSON.stringify({
    version: '1.0',
    createSurface: {
      surfaceId: 'packed-ssr',
      catalogId: HOZO_A2UI_CATALOG_ID,
      components: [{ id: 'root', component: 'Text', text: { '@path': '/greeting' } }],
      dataModel: { greeting: 'Initial' },
    },
  })}\n`
  yield `${JSON.stringify({
    version: '1.0',
    updateDataModel: { surfaceId: 'packed-ssr', path: '/greeting', value: 'Streamed packed A2UI' },
  })}\n`
}
const streamResult = await consumeA2uiStream(a2uiStore, a2uiJsonl(), { format: 'jsonl' })
assert.equal(streamResult.messagesProcessed, 2)
assert.deepEqual(streamResult.parseErrors, [])
assert.deepEqual(streamResult.protocolErrors, [])
const a2uiHtml = renderToStaticMarkup(
  createElement(A2uiSurface, { store: a2uiStore, surfaceId: 'packed-ssr' }),
)
assert.match(a2uiHtml, /Streamed packed A2UI/)

for (const peer of [
  'react-native',
  'react-native-web',
  'react-native-webview',
  'expo-video',
  'expo-audio',
  'expo-asset',
]) {
  assert.throws(() => require.resolve(peer), { code: 'MODULE_NOT_FOUND' })
}
console.log(
  'packed media/WebView/A2UI Web entries, JSONL stream, and named SSR hosts passed without Native/Expo peers',
)
