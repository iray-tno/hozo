import { Children, type ReactNode } from 'react'

/** Only space a browser collapses, as between two boxes. A no-break space is not. */
export const isBlankText = (text: string): boolean => /^[ \t\r\n]*$/.test(text)

/**
 * Children with neighbouring strings and numbers joined into one string, as
 * a browser draws them: `Pressed {count} times` is one run of text, not
 * three. Elements are left alone, with the keys React gives them.
 *
 * A run of only collapsible whitespace is dropped, as between two boxes on
 * the Web. A no-break space is not collapsible, so it stays.
 */
export function joinTextRuns(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = []
  let run = ''
  const flush = () => {
    if (!isBlankText(run)) out.push(run)
    run = ''
  }
  for (const child of Children.toArray(children)) {
    if (typeof child === 'string' || typeof child === 'number') {
      run += String(child)
    } else {
      flush()
      out.push(child)
    }
  }
  flush()
  return out
}
