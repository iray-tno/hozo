import { WebView } from '@hozo/webview'
import { useEffect, useState } from 'react'

function page(hostOrigin: string) {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Embedded help panel</title>
<style>
  :root { color-scheme: light dark; font: 1rem system-ui; }
  body { margin: 1rem; }
  button { font: inherit; }
</style>
<p>This button sends a small message to the host page.</p>
<button id="ready" type="button">Send ready</button>
<script>
  document.getElementById('ready').addEventListener('click', () => {
    window.parent.postMessage({ type: 'ready' }, ${JSON.stringify(hostOrigin)});
  });
</script>
</html>`
}

export function MessageFrame() {
  const [origin, setOrigin] = useState<string>()
  const [received, setReceived] = useState(0)
  useEffect(() => setOrigin(window.location.origin), [])

  return (
    <>
      <p role="status">Host received: {received === 0 ? 'no messages yet' : `${received} ready`}</p>
      <WebView
        srcDoc={origin ? page(origin) : undefined}
        title="Embedded help panel"
        sandbox="allow-scripts"
        onMessage={({ origin, data }) => {
          // This demo uses only our fixed srcDoc with scripts but no same-origin grant.
          // Opaque origin ("null") is not proof of trust for external content.
          if (origin !== 'null') return
          if (
            typeof data !== 'object' ||
            data === null ||
            !('type' in data) ||
            data.type !== 'ready'
          )
            return
          setReceived((count) => count + 1)
        }}
        style={{ height: 165, width: '100%' }}
      />
    </>
  )
}
