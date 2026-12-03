// The style arrives as trusted host data (`style-input.json`), never as a
// literal in this bundle, so the precomputed candidates cannot serve it.
import { HozoButton as Button } from '@hozo/ui'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import init, { compileStyle } from '../../pkg/hozo_style_spike.js'

declare global {
  interface Window {
    __spike?: Record<string, unknown>
  }
}

interface Compiled {
  classes: string[]
  css: string
  diagnostics: { code: string; message: string }[]
}

const input = await (await fetch('./style-input.json')).json()
const theme = JSON.stringify(input.theme)

const t0 = performance.now()
await init()
const t1 = performance.now()
function apply(classes: string) {
  const start = performance.now()
  const compiled: Compiled = JSON.parse(compileStyle(classes, theme))
  const ms = performance.now() - start
  const sheet = document.createElement('style')
  sheet.textContent = compiled.css
  document.head.append(sheet)
  return { className: compiled.classes.join(' '), ms, diagnostics: compiled.diagnostics }
}
const first = apply(input.classes)
const timings = { instantiateMs: t1 - t0, firstCompileMs: first.ms, warmCompileMs: [] as number[] }

function Page() {
  const [disabled, setDisabled] = useState(false)
  const [presses, setPresses] = useState(0)
  const [className, setClassName] = useState(first.className)
  window.__spike = {
    setDisabled,
    presses,
    ready: true,
    timings,
    diagnostics: first.diagnostics,
    // Compiles another trusted style after load, e.g. with the network off.
    restyle: (classes: string) => {
      const next = apply(classes)
      timings.warmCompileMs.push(next.ms)
      setClassName(next.className)
      return next.diagnostics
    },
    offlineClasses: input.offlineClasses,
  }
  return (
    <Button
      tone="quiet"
      disabled={disabled}
      onPress={() => setPresses((n) => n + 1)}
      className={className}
    >
      Approve
    </Button>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
