import { hozo } from '@hozo/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `hozo()` before `react()`: it needs to run against the original
// View/Text/Pressable/Button JSX before @vitejs/plugin-react's own
// transform touches the file.
export default defineConfig({
  plugins: [hozo(), {
    name: 'matched-rows',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/Rows.tsx')) return
      const source = code.slice(code.indexOf('export function Compiled'), code.indexOf('export function Dynamic'))
      const match = /\(active\) \? "([^"]+) (hozo-cond-[^"]+)" : "\1"/.exec(source)
      if (!match) throw new Error(code)
      const [direct, base, guard] = match
      const old = source.replace('function Compiled', 'function Joined').replace(direct, '["' + base + '", (active) && \'' + guard + '\'].filter(Boolean).join(\' \')')
      console.log(source, old)
      return code + '\n' + old
    },
  }, react()],
})
