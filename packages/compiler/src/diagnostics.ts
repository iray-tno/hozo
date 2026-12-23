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

/**
 * Where the documentation explains a code. The page is generated from the
 * catalog `hozo explain` reads (`scripts/diagnostics-reference.mjs`), one
 * heading to a code, and a heading's anchor is its text in lower case.
 */
export function diagnosticUrl(code: string): string {
  return `https://iray-tno.github.io/hozo/docs/reference/diagnostics/#${code.toLowerCase()}`
}

/**
 * Codes this process has already linked. A message says what to change but
 * not always why, and nothing told a reader there was more to read. Once per
 * code, since a build can raise the same one from every file.
 */
const linked = new Set<string>()

function linkOnce(code: string): string {
  if (linked.has(code)) return ''
  linked.add(code)
  return `\n  ${diagnosticUrl(code)}`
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
 * Set to `1` to see installed packages' warnings after all: a library's
 * author checking it from inside an app is the one reader who can act on
 * them (#2508).
 */
export const SHOW_INSTALLED_WARNINGS = 'HOZO_SHOW_DEPENDENCY_WARNINGS'

function showInstalledWarnings(): boolean {
  return typeof process !== 'undefined' && process.env[SHOW_INSTALLED_WARNINGS] === '1'
}

/**
 * The line a build ends with when it left warnings out, or nothing when it
 * left none. Dropping them without a trace gave no way to tell anything
 * had been dropped, or how to see it (#2508).
 */
export function hiddenWarningsSummary(count: number): string | undefined {
  if (count === 0) return undefined
  const warnings = count === 1 ? '1 warning' : `${count} warnings`
  return `[hozo] ${warnings} in installed packages not shown; set ${SHOW_INSTALLED_WARNINGS}=1 to show them`
}

/**
 * Diagnostics a build does not print. They are facts about the file for the
 * audits (`hozo dry-fit`, `hozo show`) to list, with nothing in the file to
 * change: a component handing on the class prop it was given is how a
 * component takes classes. Printed, it was 21 of the 57 lines `@hozo/ui`
 * raised in every build that compiled it (#2509).
 *
 * By code rather than by `info` severity: the reduced-motion hint is `info`
 * too, and it does say what to write (decision 007).
 */
export const AUDIT_ONLY: ReadonlySet<string> = new Set(['CLASS_NAME_PASSED_THROUGH'])

/**
 * Reports every diagnostic, throwing if any of them is an error, and
 * returns how many warnings it left out because an installed package
 * raised them, for the integration to sum over a build.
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
): number {
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === 'error')
  if (errors.length > 0) {
    const detail = errors
      .map((diagnostic) => `  ${diagnostic.code}: ${diagnostic.message}`)
      .join('\n')
    // Every time, not once: a failed build is read on its own, and a watcher
    // that fails twice shows only the second.
    const links = [...new Set(errors.map(({ code }) => `  ${diagnosticUrl(code)}`))].join('\n')
    throw new Error(`[hozo] ${filename} cannot be compiled:\n${detail}\n${links}`)
  }
  // After the errors: an installed package that cannot be compiled still
  // stops the build, which is a problem the app does have.
  const shown = diagnostics.filter((diagnostic) => !AUDIT_ONLY.has(diagnostic.code))
  if (isInstalledPackage(filename) && !showInstalledWarnings()) return shown.length
  for (const diagnostic of shown) {
    warn(formatDiagnostic(diagnostic, filename) + linkOnce(diagnostic.code))
  }
  return 0
}
