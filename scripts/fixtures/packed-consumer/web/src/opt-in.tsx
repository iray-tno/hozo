import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import { createA2uiBasicCatalogs } from '@hozo/a2ui/basic'
import { a2uiBasicMedia } from '@hozo/a2ui/basic/media'
import { hozoUiCatalog } from '@hozo/a2ui/catalog'
import { HOZO_A2UI_CATALOG_ID } from '@hozo/a2ui/schemas'
import { Video, type VideoProps } from '@hozo/media'
import { Audio, type AudioProps } from '@hozo/media/audio'
import { WebView, type WebViewProps } from '@hozo/webview'

const video: VideoProps = { src: '/video.mp4', accessibilityLabel: 'Product video' }
const audio: AudioProps = { src: '/audio.wav', accessibilityLabel: 'Product audio' }
const frame: WebViewProps = { srcDoc: '<p>Embedded content</p>', title: 'Product details' }
const a2uiStore = createA2uiStore({
  catalogs: [...createA2uiBasicCatalogs({ media: a2uiBasicMedia }), hozoUiCatalog],
})

// Included in the installed-package typecheck, not mounted by the browser
// fixture. Its unrelated pointer/theme checks should not fetch media.
export function OptInTypes() {
  return (
    <>
      <Video {...video} />
      <Audio {...audio} />
      <WebView {...frame} />
      <A2uiSurface store={a2uiStore} surfaceId={HOZO_A2UI_CATALOG_ID} />
    </>
  )
}
