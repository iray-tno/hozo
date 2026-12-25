import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const TEMPLATES_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'templates',
)

export const DEFAULT_DIRECTORY = 'hozo-app'
export const DEFAULT_TEMPLATE = 'vite'

export const TEMPLATES = [
  {
    name: 'vite',
    label: 'Vite',
    platforms: 'Web',
    description: 'Vite 8 + React 19 + @hozo/vite starter',
    devScript: 'dev',
  },
  {
    name: 'expo',
    label: 'Expo',
    platforms: 'iOS, Android, Web',
    description: 'Expo + Expo Router + @hozo/metro + @hozo/ui universal starter',
    devScript: 'start',
  },
  {
    name: 'next',
    label: 'Next.js',
    platforms: 'Web',
    description: 'Next.js 16 App Router + @hozo/next starter',
    devScript: 'dev',
  },
  {
    name: 'astro',
    label: 'Astro',
    platforms: 'Web',
    description: 'Astro 7 + @astrojs/react + @hozo/vite starter',
    devScript: 'dev',
  },
  {
    name: 'tanstack-start',
    label: 'TanStack Start',
    platforms: 'Web',
    description: 'TanStack Start + @hozo/vite full-stack starter',
    devScript: 'dev',
  },
  {
    name: 'dashboard',
    label: 'Dashboard',
    platforms: 'Web',
    description: 'Vite sales dashboard with @hozo/ui, @hozo/charts, and @hozo/form',
    devScript: 'dev',
  },
  {
    name: 'a2ui',
    label: 'A2UI',
    platforms: 'Web',
    description: 'Vite agent UI starter with @hozo/a2ui and @hozo/ui',
    devScript: 'dev',
  },
]

export const TEMPLATE_NAMES = TEMPLATES.map((entry) => entry.name)

export function findTemplate(name) {
  return TEMPLATES.find((entry) => entry.name === name)
}
