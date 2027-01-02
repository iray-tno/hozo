import { SegmentedControl } from '@hozo/ui'
import { useEffect, useRef, useState } from 'react'
import { ThemeGalleryScreen } from '../../examples/guides/ThemeGalleryScreen.tsx'
import { gallery } from '../../i18n/gallery.ts'
import type { Locale } from '../../lib/locale.ts'
import { GALLERY_THEMES, type GalleryThemeId, themeCssVariables } from '../../themes/index.ts'

type PreviewScheme = 'light' | 'dark'

const SWATCH_SLOTS = ['surface', 'raised', 'accent', 'danger'] as const

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to legacy copy when clipboard permissions deny writeText.
    }
  }
  if (typeof document === 'undefined') return false
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  try {
    return document.execCommand('copy')
  } finally {
    area.remove()
  }
}

export function ThemeGallery({ locale = 'en' }: { locale?: Locale }) {
  const copy = gallery[locale]
  const schemeLabel = copy.scheme
  const [scheme, setScheme] = useState<PreviewScheme>('light')
  const [copiedId, setCopiedId] = useState<GalleryThemeId | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  async function handleCopy(id: GalleryThemeId, file: string, css: string) {
    const ok = await copyText(css)
    if (!ok) {
      setAnnouncement(copy.failed(file))
      return
    }
    setCopiedId(id)
    setAnnouncement(copy.success(file))
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current))
    }, 2000)
  }

  return (
    <div className="not-content hozo-theme-gallery" data-theme-gallery>
      <div className="hozo-theme-gallery-toolbar">
        <span className="hozo-theme-gallery-toolbar-label">{schemeLabel}</span>
        <div className="hozo-ui-example">
          <SegmentedControl
            accessibilityLabel={schemeLabel}
            options={[
              { value: 'light', label: copy.light },
              { value: 'dark', label: copy.dark },
            ]}
            value={scheme}
            onValueChange={setScheme}
          />
        </div>
      </div>

      <p className="hozo-theme-gallery-sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="hozo-theme-gallery-list">
        {GALLERY_THEMES.map((theme) => {
          const isCopied = copiedId === theme.id
          const swatches = theme.swatches[scheme]
          return (
            <section
              key={theme.id}
              className="hozo-theme-gallery-card"
              aria-labelledby={`theme-gallery-${theme.id}`}
              data-theme-gallery-card={theme.id}
            >
              <header className="hozo-theme-gallery-header">
                <div className="hozo-theme-gallery-meta">
                  <div className="hozo-theme-gallery-title-row">
                    <h2 id={`theme-gallery-${theme.id}`} className="hozo-theme-gallery-title">
                      {theme.name}
                    </h2>
                    <span className="hozo-theme-gallery-swatches" aria-hidden="true">
                      {SWATCH_SLOTS.map((slot, index) => (
                        <span
                          key={`${theme.id}-${slot}`}
                          className="hozo-theme-gallery-swatch"
                          style={{ backgroundColor: swatches[index] }}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="hozo-theme-gallery-summary">
                    {copy.summary(theme.id, theme.summary)}
                  </p>
                </div>

                <button
                  type="button"
                  className="hozo-theme-gallery-copy"
                  data-theme-copy={theme.id}
                  onClick={() => handleCopy(theme.id, theme.file, theme.css)}
                >
                  {isCopied ? copy.copied(theme.file) : copy.copy(theme.file)}
                </button>
              </header>

              <div
                className="hozo-ui-example hozo-theme-gallery-stage"
                lang="en"
                data-theme-gallery-preview={theme.id}
                data-theme-gallery-scheme={scheme}
                style={themeCssVariables(theme, scheme)}
              >
                <ThemeGalleryScreen headingLevel={3} />
              </div>

              <details className="hozo-theme-gallery-source">
                <summary className="hozo-theme-gallery-source-summary">
                  {copy.view(theme.file)}
                </summary>
                <pre className="hozo-theme-gallery-source-pre">
                  <code>{theme.css}</code>
                </pre>
              </details>
            </section>
          )
        })}
      </div>
    </div>
  )
}
