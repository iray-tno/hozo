// Turns TSX into JavaScript the render suites can run.
//
// esbuild rather than the `tsc` binary. TypeScript 7 exposes no
// `transpileModule`, so using it meant starting the compiler for every module
// loaded, and a Native suite loads each of Hozo's `.tsx` components that way:
// 14.5 of one suite's 15.4 seconds were spent waiting for it. Nothing here
// wants type checking; `typecheck.ts` and `typecheck-web.ts` ask `tsc` that.

import { transformSync } from 'esbuild'

/**
 * Types removed and JSX lowered, nothing else.
 *
 * The automatic JSX runtime, because generated code has no `React` in scope.
 * The repository's `tsconfig.json` is not consulted: the options are these.
 */
export function transpileTsx(source: string, format: 'esm' | 'cjs'): string {
  return transformSync(source, {
    loader: 'tsx',
    format,
    jsx: 'automatic',
    target: 'es2022',
    tsconfigRaw: '{}',
  }).code
}

/** Runs transpiled CommonJS and returns what it exports. */
export function evaluateCommonJs(
  code: string,
  require: (specifier: string) => unknown,
): Record<string, unknown> {
  // A plain function rather than a module loader. `module` is here because
  // esbuild assigns `module.exports` where `tsc` filled in `exports`.
  const module = { exports: {} as Record<string, unknown> }
  new Function('require', 'module', 'exports', code)(require, module, module.exports)
  return module.exports
}
