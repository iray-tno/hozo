// Metro's transform worker for an Expo project, around the one the project
// already had. `withHozo` installs it only there: it relies on two things of
// Expo's, a worker that transforms `.css` files and a serializer that reads
// CSS from a JavaScript module's `data.css`. See `web-css.ts`.

import { createRequire } from 'node:module'
import { webCssCalls } from './web-css.ts'

const require = createRequire(import.meta.url)

/** Where `withHozo` records the worker this one wraps. */
export const UPSTREAM_WORKER = 'hozo_upstreamTransformerPath'

interface WorkerConfig {
  [UPSTREAM_WORKER]?: string
  [key: string]: unknown
}

interface WorkerOptions {
  platform?: string | null
  type?: string
  customTransformOptions?: { environment?: string }
  [key: string]: unknown
}

interface TransformResult {
  output: { type: string; data: Record<string, unknown> }[]
  [key: string]: unknown
}

interface UpstreamWorker {
  transform(
    config: WorkerConfig,
    projectRoot: string,
    filename: string,
    data: Buffer,
    options: WorkerOptions,
  ): Promise<TransformResult>
  getCacheKey?(config: WorkerConfig, options?: unknown): string
}

function upstreamWorker(config: WorkerConfig): UpstreamWorker {
  const file = config[UPSTREAM_WORKER]
  if (!file)
    throw new Error(
      '[hozo] the Metro transform worker was used without `withHozo`, which records the worker it wraps',
    )
  return require(file) as UpstreamWorker
}

export function getCacheKey(config: WorkerConfig, options?: unknown): string {
  return upstreamWorker(config).getCacheKey?.(config, options) ?? ''
}

export async function transform(
  config: WorkerConfig,
  projectRoot: string,
  filename: string,
  data: Buffer,
  options: WorkerOptions,
): Promise<TransformResult> {
  const upstream = upstreamWorker(config)
  if (options.platform !== 'web' || options.type === 'asset')
    return upstream.transform(config, projectRoot, filename, data, options)

  let css: Record<string, unknown> | undefined
  const result = await webCssCalls.run(
    {
      async attach(source) {
        // As Expo treats a `.css` file: the project's PostCSS config, its
        // browser targets, and minifying for production. The name is only a
        // label; nothing reads a file there.
        const sheet = await upstream.transform(
          config,
          projectRoot,
          `${filename}.hozo.css`,
          Buffer.from(source),
          { ...options, type: 'module' },
        )
        const data = sheet.output[0]?.data.css as Record<string, unknown> | undefined
        if (typeof data?.code !== 'string')
          throw new Error(
            `[hozo] ${filename}: this project's Metro transform worker returned no CSS for a ` +
              'stylesheet. Hozo needs the one from `expo/metro-config`.',
          )
        css = data
        return data.code
      },
    },
    () => upstream.transform(config, projectRoot, filename, data, options),
  )
  const module = result.output[0]
  if (css && module) module.data = { ...module.data, css }
  return result
}
