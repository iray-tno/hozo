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
      const match = /\["([^"]+)", \(active\) && '([^']+)'\]\.filter\(Boolean\)\.join\(' '\)/.exec(source)
      if (!match) throw new Error(code)
      const [joined, base, guard] = match
      const direct = source.replace('function Compiled', 'function Direct').replace(joined, `active ? "${base} ${guard}" : "${base}"`)
      console.log(source, direct)
      return code + '\n' + direct
    },
  }, react()],
})
