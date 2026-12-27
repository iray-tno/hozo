import type { CSSProperties } from 'react'
import duskCss from './dusk.css?raw'
import forestCss from './forest.css?raw'
import graphiteCss from './graphite.css?raw'
import oceanCss from './ocean.css?raw'
import {
  type GalleryThemeId,
  RESOLVED_GALLERY_THEMES,
  type ResolvedGalleryTheme,
} from './resolved-themes.ts'
import roseCss from './rose.css?raw'
import timberCss from './timber.css?raw'

export type { GalleryThemeId, ResolvedGalleryTheme }

export interface GalleryTheme extends ResolvedGalleryTheme {
  /** Exact standalone CSS file contents a consumer copies into their app. */
  css: string
}

const RAW_CSS: Record<GalleryThemeId, string> = {
  timber: timberCss,
  forest: forestCss,
  ocean: oceanCss,
  rose: roseCss,
  graphite: graphiteCss,
  dusk: duskCss,
}

export const GALLERY_THEMES: readonly GalleryTheme[] = RESOLVED_GALLERY_THEMES.map((theme) => ({
  ...theme,
  css: RAW_CSS[theme.id],
}))

export type ThemePreviewScheme = 'system' | 'light' | 'dark'

/**
 * CSS custom properties that scope one gallery theme to a preview container.
 *
 * - `'system'` sets both `--color-hozo-*` and `--color-hozo-*--dark`, letting
 *   the host's `prefers-color-scheme` (or `[data-theme="dark"]`) choose which
 *   half applies. Storybook uses this so `check-a11y.mjs` audits both schemes.
 * - `'light'` or `'dark'` writes the chosen scheme into both custom property
 *   slots so a preview inside Starlight stays in the scheme the reader picked
 *   even when the surrounding docs page is in the opposite scheme.
 */
export function themeCssVariables(
  theme: ResolvedGalleryTheme,
  scheme: ThemePreviewScheme = 'system',
): CSSProperties {
  const vars: Record<string, string> = {}
  for (const [token, lightValue] of Object.entries(theme.lightVars)) {
    const darkValue = theme.darkVars[token] ?? lightValue
    if (scheme === 'light') {
      vars[token] = lightValue
      vars[`${token}--dark`] = lightValue
    } else if (scheme === 'dark') {
      vars[token] = darkValue
      vars[`${token}--dark`] = darkValue
    } else {
      vars[token] = lightValue
      vars[`${token}--dark`] = darkValue
    }
  }
  return vars as CSSProperties
}
