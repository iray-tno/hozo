import { View } from '@hozo/core'
import { CodeDiff } from '@hozo/ui'

const patch = [
  '@@ -12,4 +12,5 @@ export function connect(options: Options) {',
  '   const host = options.host ?? "localhost"',
  '-  const port = options.port ?? 3000',
  '+  const port = options.port ?? 8080',
  '+  const tls = options.tls ?? true',
  '   return { host, port, tls }',
  '@@ -40,3 +41,3 @@ export function retryDelay(attempt: number) {',
  '-  return attempt * 250',
  '+  return Math.min(attempt * 500, 5000)',
  ' }',
].join('\n')

export function CodeDiffDemo() {
  return (
    <View className="w-full max-w-2xl">
      <CodeDiff title="src/connect.ts" patch={patch} />
    </View>
  )
}
