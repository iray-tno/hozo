import { hozo } from '@hozo/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [hozo({ css: 'src/index.css' }), react()],
  // The workspace packages link their own React, and a second copy has no hooks.
  resolve: { dedupe: ['react', 'react-dom'] },
})
