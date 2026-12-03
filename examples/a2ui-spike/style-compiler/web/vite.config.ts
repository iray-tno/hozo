// Two builds of one page, compared in `measure.mjs`:
// SPIKE_MODE=precomputed -- the style is a literal, so the precomputed candidate path serves it;
// SPIKE_MODE=on-device   -- the style arrives as trusted host data and is compiled on the device.
//
// Each build's project root is its own page directory, so the literal in
// `precomputed/` cannot reach the runtime build's precomputed candidates.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hozo } from '@hozo/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const here = path.dirname(fileURLToPath(import.meta.url))
const mode = process.env.SPIKE_MODE === 'precomputed' ? 'precomputed' : 'on-device'
const page = path.join(here, mode)

export default defineConfig({
  root: page,
  publicDir: mode === 'on-device' ? path.join(here, '..', 'public') : false,
  plugins: [hozo({ root: page, css: path.join(here, '..', '..', 'src', 'index.css') }), react()],
  build: { outDir: path.join(here, '..', `dist-${mode}`), emptyOutDir: true },
})
