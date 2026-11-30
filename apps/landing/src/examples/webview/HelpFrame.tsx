import { WebView } from '@hozo/webview'

const help = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Help centre</title>
<style>
  :root { color-scheme: light dark; font: 1rem system-ui; }
  body { margin: 1rem; }
</style>
<h1>Help centre</h1>
<details>
  <summary>Where are my saved items?</summary>
  <p>Open Saved in the app to find your bookmarks.</p>
</details>
</html>`

export function HelpFrame() {
  return (
    <WebView srcDoc={help} title="Help centre" sandbox="" style={{ height: 200, width: '100%' }} />
  )
}
