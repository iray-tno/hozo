/**
 * Showing what was typed in a password field, on React Native (#2931). It
 * hides again when the enclosing `Form` submits; there is no other submit here.
 */
import { type RefObject, useContext, useEffect, useRef, useState } from 'react'
import type { TextInput } from 'react-native'
import { FormContext } from './form.native.tsx'

export function usePasswordReveal(): {
  field: RefObject<TextInput | null>
  shown: boolean
  toggle: () => void
} {
  const field = useRef<TextInput | null>(null)
  const [shown, setShown] = useState(false)
  const form = useContext(FormContext)
  useEffect(() => form?.onSubmitted(() => setShown(false)), [form])
  return { field, shown, toggle: () => setShown((last) => !last) }
}
