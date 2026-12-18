// How a module's CSS gets from the Babel transformer, which is where Hozo
// lowers a file, to Metro's transform worker, which is what returns the
// module to Metro.
//
// Vite and Next are handed CSS as a file or virtual module beside the source.
// Metro cannot be: it resolves an import as soon as the importing module is
// transformed, in another process, and a stylesheet that worker writes may
// not be in Metro's file map yet. One rebuild in #2815's prototype shipped a
// page without its styles that way. Expo's serializer also collects CSS from
// `output[0].data.css` of a JavaScript module, which is how it ships CSS
// Modules, so the module carries its own and there is no second file.
//
// The two ends run in one process and one call, but several files can be in
// flight at once, and so can one file for the browser and for the server. An
// `AsyncLocalStorage` keeps each call's CSS its own.

import { AsyncLocalStorage } from 'node:async_hooks'

export interface WebCssCall {
  /** Runs a stylesheet through the CSS pipeline Expo gives a `.css` file,
   * keeps the result for this module, and returns its text. */
  attach(css: string): Promise<string>
}

// On the global rather than in module scope: a project that loads one end
// from `dist` and the other from a second copy must still meet here.
const KEY = Symbol.for('hozo.metro.web-css')
const shared = globalThis as { [KEY]?: AsyncLocalStorage<WebCssCall> }
shared[KEY] ??= new AsyncLocalStorage<WebCssCall>()

export const webCssCalls: AsyncLocalStorage<WebCssCall> = shared[KEY]

/** The id Expo gives a module's stylesheet in the HTML it serves. */
function styleId(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9_]/g, '_')
}

/**
 * Statements that put a module's CSS in the page, for the dev server.
 *
 * An export collects the CSS into files. The dev server sends it inside the
 * HTML it renders, and nowhere else, so a module loaded or edited afterwards
 * has to add its own. The attribute is Expo's: it names the `<style>` from
 * the HTML, which this replaces rather than repeats.
 */
export function developmentStyle(css: string, filename: string): string {
  const id = JSON.stringify(styleId(filename))
  return `
;(function () {
  if (typeof document === 'undefined') return
  var style = document.createElement('style')
  style.setAttribute('data-expo-css-hmr', ${id})
  style.setAttribute('data-expo-loader', 'css')
  style.appendChild(document.createTextNode(${JSON.stringify(css)}))
  var previous = document.querySelector('[data-expo-css-hmr=' + ${id} + ']')
  if (previous) previous.parentNode.replaceChild(style, previous)
  else document.head.appendChild(style)
})()
`
}
