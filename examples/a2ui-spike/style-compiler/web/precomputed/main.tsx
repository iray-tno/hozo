import { HozoButton as Button } from '@hozo/ui'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'

declare global {
  interface Window {
    __spike?: Record<string, unknown>
  }
}

function Page() {
  const [disabled, setDisabled] = useState(false)
  const [presses, setPresses] = useState(0)
  window.__spike = { setDisabled, presses, ready: true }
  return (
    <Button
      tone="quiet"
      disabled={disabled}
      onPress={() => setPresses((n) => n + 1)}
      className="bg-[#7c3aed] disabled:opacity-50"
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
