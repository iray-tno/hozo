/**
 * Showing what was typed in a password field, on the Web (#2931).
 *
 * The same `<input>` changes its `type`, so its `autocomplete`, its name and
 * its value stay what a password manager read. The browser may drop the caret
 * when the type changes, so it is put back.
 *
 * It hides again when its form is submitted: the browser offers to save a
 * password from a password field, and what was shown should not stay on a
 * screen somebody has finished with.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function usePasswordReveal() {
  const field = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const caret = useRef<[number | null, number | null] | null>(null)
  const [shown, setShown] = useState(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: `shown` is the change of type this follows
  useLayoutEffect(() => {
    const at = caret.current
    caret.current = null
    if (at) field.current?.setSelectionRange(at[0], at[1])
  }, [shown])

  useEffect(() => {
    // On the document, so a field moved into a form later is found too.
    const hide = (event: Event) => {
      if (field.current?.form && event.target === field.current.form) setShown(false)
    }
    document.addEventListener('submit', hide, true)
    return () => document.removeEventListener('submit', hide, true)
  }, [])

  const toggle = () => {
    const node = field.current
    if (node) caret.current = [node.selectionStart, node.selectionEnd]
    setShown((last) => !last)
  }
  return { field, shown, toggle }
}
