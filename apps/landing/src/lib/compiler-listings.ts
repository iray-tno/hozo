import { loadTheme } from '@hozo/tailwind'
import type { CodeLine } from '@hozo/typography/code/model'
import { highlightCodeListings } from './code-highlighting.ts'

export interface CompilerListingSource {
  source: string
  web: { jsx: string; css: string }
  native: string
}

export interface CompilerListingLines {
  source: CodeLine[]
  web: CodeLine[]
  native: CodeLine[]
}

/** Build-time only: the islands get styled text, not a parser or compiler. */
export async function highlightCompilerListings<T extends CompilerListingSource>(
  samples: readonly T[],
  themeSource: string,
  root = process.cwd(),
) {
  const theme = await loadTheme(themeSource, root)
  const tsx = await highlightCodeListings(
    Object.fromEntries(
      samples.flatMap((sample, index) => [
        [`source-${index}`, sample.source],
        [`web-${index}`, sample.web.jsx],
        [`native-${index}`, sample.native],
      ]),
    ),
    theme,
  )
  const css = await highlightCodeListings(
    Object.fromEntries(
      samples.flatMap((sample, index) => (sample.web.css ? [[index, sample.web.css]] : [])),
    ),
    theme,
    'css',
  )
  return samples.map(({ source: _source, web: _web, native: _native, ...metadata }, index) => {
    const markup = tsx[`web-${index}`]!.lines
    const stylesheet = css[index]?.lines
    return {
      ...metadata,
      source: tsx[`source-${index}`]!.lines,
      web: stylesheet ? [...markup, { tokens: [] }, ...stylesheet] : markup,
      native: tsx[`native-${index}`]!.lines,
    }
  })
}
