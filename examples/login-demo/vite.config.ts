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
      const spread = '{...hozoInteractive(press)}'
      if (!direct.includes(spread)) throw new Error(direct)
      const explicit = 'aria-disabled={props["aria-disabled"]} data-hozo-disabled={props["data-hozo-disabled"]} data-hozo-pressable={props["data-hozo-pressable"]} tabIndex={props.tabIndex} onClick={props.onClick} onKeyDown={props.onKeyDown} onKeyUp={props.onKeyUp}'
      const variants = [
        direct,
        direct.replace('function Direct','function Hoisted').replace(spread,'{...props}'),
        direct.replace('function Direct','function Explicit').replace(spread,explicit),
        source.replace('function Compiled','function Joined').replace(spread,explicit),
      ]
      console.log(source, ...variants)
      return code + '\nconst props = hozoInteractive(press)\n' + variants.join('\n')
    },
  }, react()],
})
