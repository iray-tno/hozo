// One file of an Expo project, compiled for `platform: 'web'`.
//
// Metro resolves every Hozo package's Web half for that platform. Compiling
// the app's own files to React Native, as `@hozo/metro` did for every
// platform until #2815, put the two halves in one bundle: a blank page. So
// the Web goes through the lowering `@hozo/vite` and `@hozo/next` use, and
// what is left here is what only Metro needs: how CSS travels (`web-css.ts`),
// and imports split by name, since Metro does not tree-shake by default.

import path from 'node:path'
import type { Compiler } from '@hozo/compiler'
import { reportDiagnostics } from '@hozo/compiler/diagnostics'
import { lowerModule, sideEffectImport, webModuleImportEdit } from '@hozo/compiler/lower'
import {
  importSpecifier,
  type StylexModuleCache,
  scannableFile,
  semanticModuleEligible,
} from '@hozo/compiler/project'
import { metroCarrierOwnerBindings, readMetroCarrierOwners } from './carrier-owner-routes.ts'
import type { MetroWebState } from './config.ts'
import { modularizeHozoImports } from './modular-imports.ts'
import type { MetroTailwindWorker } from './tailwind-worker.ts'
import { developmentStyle, webCssCalls } from './web-css.ts'
import { recordWithheld } from './withheld-warnings.ts'

export interface WebModuleRequest {
  source: string
  /** As Metro names it, relative to the project: the dev server's style id. */
  filename: string
  projectRoot: string
  web: MetroWebState
  compiler: Compiler
  worker?: MetroTailwindWorker
  stylexModules?: StylexModuleCache
  dev: boolean
  /** Expo's copy for server rendering, beside the browser's of the same file. */
  server: boolean
}

/** The source for the project's own Babel transformer, with its CSS attached
 * to the module Metro is transforming. */
export async function transformWebModule(request: WebModuleRequest): Promise<string> {
  const { source, projectRoot, web, compiler, worker, stylexModules } = request
  const absolute = path.resolve(projectRoot, request.filename)
  const file = scannableFile(
    absolute,
    (candidate) => web.packageSources?.includes(candidate) === true,
  )
  if (!file || !semanticModuleEligible(file, 'web'))
    return modularizeHozoImports(source, absolute, 'web')

  const bindings = web.carrierOwners
    ? metroCarrierOwnerBindings(readMetroCarrierOwners(web.carrierOwners), source, file, 'web')
    : undefined
  const options = {
    unloweredReactNativeJsx: web.unloweredReactNativeJsx,
    // Empty on purpose where there are none: the compiler must not guess an
    // owner contract from a package's name.
    auditedOwners: bindings?.contracts ?? [],
  }
  const lowered = worker
    ? await worker.transformWeb(source, file, projectRoot, stylexModules, options)
    : lowerModule(source, file, file, compiler, projectRoot, stylexModules, options)

  let code = lowered?.code ?? source
  if (lowered) {
    // The browser's compile of this file says the warnings. An error stops both.
    const withheld = reportDiagnostics(lowered.diagnostics, file, (message) => {
      if (!request.server) console.warn(message)
    })
    recordWithheld(projectRoot, request.filename, 'components', withheld)
  }
  // A page of nothing but library components compiles to no CSS of its own,
  // and still needs the sheet their classes are in.
  if (lowered || web.packageCandidates) {
    const edit = webModuleImportEdit(
      code,
      sideEffectImport(importSpecifier(file, web.basePath)) +
        sideEffectImport(importSpecifier(file, web.candidatePath)),
      file,
    )
    code = code.slice(0, edit.spanStart) + edit.replacement + code.slice(edit.spanEnd)
  }
  code = bindings ? bindings.rewrite(code) : modularizeHozoImports(code, file, 'web')
  if (lowered?.css.trim()) {
    const call = webCssCalls.getStore()
    if (!call)
      throw new Error(
        `[hozo] ${file}: no way to deliver this module's CSS. Something replaced the ` +
          '`transformerPath` that `withHozo` set; give `withHozo` the finished Metro config.',
      )
    const css = await call.attach(lowered.css)
    if (request.dev) code += developmentStyle(css, request.filename)
  }
  return code
}
