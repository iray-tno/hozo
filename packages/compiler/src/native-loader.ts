export type NativeRequire = (specifier: string) => unknown

export interface NativeLoadOptions {
  require: NativeRequire
  localPath: string
  platform?: NodeJS.Platform
  arch?: string
  override?: string
  libc?: 'gnu' | 'musl'
}

export function nativePackageName(
  platform: NodeJS.Platform,
  arch: string,
  libc: 'gnu' | 'musl' = 'gnu',
): string | undefined {
  const target =
    platform === 'win32' && (arch === 'x64' || arch === 'arm64')
      ? `win32-${arch}-msvc`
      : platform === 'darwin' && (arch === 'x64' || arch === 'arm64')
        ? `darwin-${arch}`
        : platform === 'linux' && (arch === 'x64' || arch === 'arm64')
          ? `linux-${arch}-${libc}`
          : undefined
  return target ? `@hozo/compiler-${target}` : undefined
}

function detectLibc(): 'gnu' | 'musl' {
  if (process.platform !== 'linux') return 'gnu'
  const report = process.report?.getReport() as { header?: { glibcVersionRuntime?: string } }
  return report.header?.glibcVersionRuntime ? 'gnu' : 'musl'
}

/**
 * The WebAssembly build, tried after the platform package. Spelled out
 * rather than imported from `native-targets.ts`, which the published
 * runtime does not otherwise load; `native-targets.test.ts` holds the two
 * to the same name.
 */
export const WASI_PACKAGE_NAME = '@hozo/compiler-wasm32-wasi'

const NOT_INSTALLED = 'not installed'

/**
 * One line on why a candidate did not load. "Not installed" only when the
 * candidate itself is what could not be found: a package that is present but
 * misses one of its own dependencies also throws `MODULE_NOT_FOUND`, and that
 * is the line somebody needs to see.
 */
function failureReason(candidate: string, error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown }
  const text = typeof message === 'string' ? message : String(error)
  if (code === 'MODULE_NOT_FOUND' && text.includes(`'${candidate}'`)) return NOT_INSTALLED
  const line = text.split('\n')[0]!.trim() || 'failed to load'
  return line.length > 200 ? `${line.slice(0, 199)}…` : line
}

/** Loads a development addon, the matching platform package, or the WASI build. */
export function loadNativeBinding<T>(options: NativeLoadOptions): T {
  const platform = options.platform ?? process.platform
  const arch = options.arch ?? process.arch
  const override = options.override ?? process.env.HOZO_NATIVE_BINDING
  const platformPackage = nativePackageName(platform, arch, options.libc ?? detectLibc())
  // Last, so a native addon always wins where one exists: the WASI build
  // compiles about half as fast. It is what a WebContainer (StackBlitz),
  // which cannot load a native addon at all, falls through to.
  const candidates = override
    ? [override]
    : [options.localPath, platformPackage, WASI_PACKAGE_NAME].filter(
        (candidate): candidate is string => !!candidate,
      )
  const failures: unknown[] = []
  const reasons = new Map<string, string>()

  for (const candidate of candidates) {
    try {
      const loaded = options.require(candidate) as { default?: T } | T
      return ((loaded as { default?: T }).default ?? loaded) as T
    } catch (error) {
      failures.push(error)
      reasons.set(candidate, failureReason(candidate, error))
    }
  }

  const tried =
    candidates.map((candidate) => `  - ${candidate}: ${reasons.get(candidate)}`).join('\n') ||
    '  - none'
  const platformPresent =
    platformPackage !== undefined &&
    reasons.has(platformPackage) &&
    reasons.get(platformPackage) !== NOT_INSTALLED
  const hint = override
    ? `HOZO_NATIVE_BINDING points to ${override}, but it could not be loaded.`
    : platformPresent
      ? // Installed and still unloadable: a WebContainer such as StackBlitz,
        // whose installer picks the Linux package but cannot load an addon.
        `${platformPackage} is installed but could not be loaded. Where no native addon can load, install ${WASI_PACKAGE_NAME}, which runs anywhere WebAssembly does.`
      : platformPackage
        ? `Install @hozo/compiler normally so its optional ${platformPackage} dependency is present.`
        : `Hozo does not yet ship a native compiler for ${platform}/${arch}; ${WASI_PACKAGE_NAME} runs anywhere WebAssembly does.`
  throw new Error(
    `@hozo/compiler: no native addon could be loaded for ${platform}/${arch}.\n` +
      `Tried:\n${tried}\n${hint}\n` +
      `Repository contributors can run \`pnpm --filter @hozo/compiler build:native\`.`,
    { cause: new AggregateError(failures, 'Native addon load failures') },
  )
}
