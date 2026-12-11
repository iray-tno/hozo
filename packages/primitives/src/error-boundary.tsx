// The Web half of ErrorBoundary: its bare fallback is DOM elements with
// inline styles, and nothing from Hozo (decision 017). The Web half of a
// split component writes the DOM (decision 010); the shared part does not.

import { type CSSProperties, useEffect, useRef } from 'react'
import {
  type BareFallbackProps,
  createErrorBoundary,
  describeError,
} from './error-boundary-base.tsx'

export {
  defaultErrorBoundaryLabels,
  describeError,
  type ErrorBoundaryLabels,
  type ErrorBoundaryProps,
  type FallbackProps,
} from './error-boundary-base.tsx'

// System colours follow the page's light or dark scheme without a theme.
// No outer margin and no height of its own: a boundary may wrap one card or
// one chart, and its fallback has to fit where that was.
const box: CSSProperties = {
  boxSizing: 'border-box',
  maxWidth: '40rem',
  margin: 0,
  padding: '1.5rem',
  border: '1px solid GrayText',
  borderRadius: '0.5rem',
  background: 'Canvas',
  color: 'CanvasText',
  font: '1rem/1.5 system-ui, sans-serif',
}
const heading: CSSProperties = { margin: '0 0 0.5rem', fontSize: '1.25rem', fontWeight: 600 }
const stack: CSSProperties = {
  margin: '0.5rem 0 0',
  maxHeight: '16rem',
  overflow: 'auto',
  whiteSpace: 'pre-wrap',
  fontSize: '0.8125rem',
}
const actions: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem',
  marginTop: '1rem',
}
const action: CSSProperties = { minHeight: '2.75rem', padding: '0 1rem', font: 'inherit' }

/**
 * Takes focus when focus was inside what failed and went with it, so a
 * keyboard or screen reader user lands here rather than at the top of the
 * page. Focus anywhere else stays where it is: a boundary around one widget
 * should not pull the reader away from the rest of the page.
 */
export function BareFallback({ error, reset, labels, details }: BareFallbackProps) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const active = globalThis.document?.activeElement
    if (active == null || active === globalThis.document.body) title.current?.focus()
  }, [])
  const described = details ? describeError(error) : undefined
  return (
    <div role="alert" style={box}>
      <h2 ref={title} tabIndex={-1} style={heading}>
        {labels.title}
      </h2>
      <p style={{ margin: 0 }}>{labels.message}</p>
      {described ? (
        <details style={{ marginTop: '1rem' }}>
          <summary>{labels.details}</summary>
          <pre style={stack}>{described.stack ?? described.message}</pre>
        </details>
      ) : null}
      <div style={actions}>
        <button type="button" style={action} onClick={reset}>
          {labels.retry}
        </button>
        <button type="button" style={action} onClick={() => globalThis.location?.reload()}>
          {labels.reload}
        </button>
      </div>
    </div>
  )
}

// Development unless the build says production. A bundler replaces the
// expression; with no bundler and no `process` this reads as production,
// which only hides the stack, never shows it to a user.
function development(): boolean {
  try {
    return process.env.NODE_ENV !== 'production'
  } catch {
    return false
  }
}

/**
 * Catches a render error below it and shows a fallback instead of a blank
 * window. The last fallback is built from the host alone, so it survives a
 * failure in Hozo itself (decision 017). It does not catch errors in event
 * handlers, async code, server rendering or module evaluation.
 */
export const ErrorBoundary = createErrorBoundary(BareFallback, development)
