// One policy for what a diagnostic does, shared by every integration.
//
// It was four policies. Metro threw on an error-severity diagnostic and
// warned otherwise; Vite and Next warned on everything, including errors.
// That difference read as deliberate -- Native has cases with no correct
// output, Web mostly doesn't -- but it was not: every error-severity
// diagnostic Hozo can emit today happens to come from the Native backend,
// so the Web integrations had simply never been handed one. The first Web
// error added would have been printed as a warning and shipped.
//
// So the policy lives here instead, once, and says the same thing whichever
// bundler is asking. Today it changes no behaviour, which is the point of
// doing it now rather than after something depends on the gap.

import type { CompileDiagnostic } from './index.ts'

/** Where an integration sends a warning. */
export type WarnFn = (message: string) => void

/**
 * One line for a diagnostic, naming the file when there is one. Vite prints
 * a plugin's warning without the module it came from, so a warning without
 * the name was one nobody could find (#2491).
 */
export function formatDiagnostic(diagnostic: CompileDiagnostic, filename?: string): string {
  const where = filename ? `${displayPath(filename)}: ` : ''
  return `[hozo] ${where}${diagnostic.code}: ${diagnostic.message}`
}

/** Relative to where the build was started, when it is under it. */
function displayPath(filename: string): string {
  const file = filename.replaceAll('\\', '/')
  const cwd = typeof process === 'undefined' ? '' : `${process.cwd().replaceAll('\\', '/')}/`
  return cwd && file.startsWith(cwd) ? file.slice(cwd.length) : file
}

/**
 * Whether a file belongs to an installed package rather than the project.
 *
 * A package that ships source, as `@hozo/ui` does, is compiled with the
 * app, and its warnings are about code the app's author cannot edit: 58 of
 * them on a build that used four of its components (#2491). They are its
 * maintainers' to act on, where the package is built from its own repository,
 * not under `node_modules`. In a workspace, a linked package resolves to its
 * real path and still warns.
 */
export function isInstalledPackage(filename: string): boolean {
  // Metro names files relative to the project root, with no leading slash.
  return /(?:^|[\\/])node_modules[\\/]/.test(filename)
}

/**
 * Reports every diagnostic, throwing if any of them is an error.
 *
 * Throwing rather than returning a flag: an integration that forgot to
 * check the flag would compile the module anyway, which is the failure this
 * replaces. The message names the file, because a bundler that catches this
 * shows the stack and not the source.
 */
export function reportDiagnostics(
  diagnostics: CompileDiagnostic[],
  filename: string,
  warn: WarnFn,
): void {
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === 'error')
  if (errors.length > 0) {
    const detail = errors
      .map((diagnostic) => `  ${diagnostic.code}: ${diagnostic.message}`)
      .join('\n')
    throw new Error(`[hozo] ${filename} cannot be compiled:\n${detail}`)
  }
  // After the errors: an installed package that cannot be compiled still
  // stops the build, which is a problem the app does have.
  if (isInstalledPackage(filename)) return
  for (const diagnostic of diagnostics) {
    warn(formatDiagnostic(diagnostic, filename))
  }
}
