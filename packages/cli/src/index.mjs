// `hozo`, the one command (RFC 011, docs/rfcs/011-hozo-cli.md).
//
// This module owns routing, help, aliases and exit codes, and nothing else.
// Each command's logic stays in its own module, or in the package whose data
// it reads, and is imported only when that command runs, so `hozo --help`
// loads no compiler addon.

import { readFileSync } from 'node:fs'

/**
 * Exit codes, the same on every command (RFC 011 §3.5). The split is the one
 * a CI step branches on: `1` means fix the code, `2` means fix the
 * invocation or the install. Finer reasons are string codes, not more exits.
 */
export const EXIT = { passed: 0, findings: 1, error: 2 }

/** An invocation `hozo` cannot run, with a stable string `code`. */
export class CliError extends Error {
  constructor(message, code) {
    super(message)
    this.code = code
  }
}

const COMMANDS = {
  'dry-fit': {
    alias: 'migration-audit',
    summary: 'Before adoption: report what Hozo would do with a React Native checkout',
    run: dryFit,
  },
  square: {
    alias: 'doctor',
    summary: 'After adoption: check that a project is set up as Hozo needs',
    run: square,
  },
  'a11y-report': {
    summary: 'Render an accessibility review report from a saved dry-fit or square JSON report',
    run: a11yReport,
  },
  manifest: {
    summary: "Build a component package's hozo.manifest.json, or --check it",
    run: manifest,
  },
  links: {
    summary: 'Generate or --check the Universal Links and App Links verification files',
    run: links,
  },
  explain: {
    summary: 'Explain a diagnostic code: what it means, an example, and the message',
    run: explain,
  },
  show: {
    summary: 'Print what a file compiles to on the Web and on Native, with its diagnostics',
    run: show,
  },
  widget: {
    summary: 'Emit standalone SwiftUI (WidgetKit) and Android Jetpack Glance widgets from TSX',
    run: widget,
  },
  init: {
    summary: 'Add Hozo to a project that already builds: install, stylesheet, config',
    run: init,
  },
  add: {
    summary: 'Copy a component, theme or screen into the project as editable source',
    run: add,
  },
  spec: {
    summary:
      'Inspect @hozo/ui component specs and tokens, or export the @hozo/a2ui JSON Schema catalog',
    run: spec,
  },
  mcp: {
    summary: 'Serve the read-only commands as Model Context Protocol tools, over stdio',
    run: mcp,
  },
}

// Names a later RFC specifies (RFC 011 §7). Reserved so no other command
// takes them, and refused with a reason rather than as a typo. Empty since
// `mcp` shipped; kept for the next one.
const RESERVED = []

const ALIASES = Object.fromEntries(
  Object.entries(COMMANDS)
    .filter(([, command]) => command.alias)
    .map(([name, command]) => [command.alias, name]),
)

function version() {
  return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
}

function help() {
  const width = Math.max(...Object.keys(COMMANDS).map((name) => name.length))
  const rows = Object.entries(COMMANDS).map(
    ([name, command]) =>
      `  ${name.padEnd(width)}  ${command.summary}${command.alias ? ` (alias: ${command.alias})` : ''}`,
  )
  return `Usage: hozo <command> [options]

Commands:
${rows.join('\n')}

Run \`hozo <command> --help\` for a command's options.

Options:
  --help     Show this help
  --version  Show the installed version

Exit codes: 0 passed, 1 findings at or above --fail-on, 2 the command could not run.
`
}

/**
 * Report an invocation that could not run: one line on stderr, and with
 * `--format json` the same as a JSON object on stdout, for a caller that
 * reads only stdout. Returns the exit code.
 */
function fail(io, prefix, error, argv) {
  io.stderr.write(`${prefix}: ${error.message} [${error.code}]\n`)
  const format = argv.indexOf('--format')
  if (format >= 0 && argv[format + 1] === 'json')
    io.stdout.write(
      `${JSON.stringify({ error: { code: error.code, message: error.message } }, null, 2)}\n`,
    )
  return EXIT.error
}

async function dryFit(argv, io) {
  const { AuditInputError, runCli } = await import('./audit/index.mjs')
  try {
    const report = await runCli(argv, { stdout: io.stdout })
    if (!report?.failurePolicy?.exitCode) return EXIT.passed
    io.stderr.write(`hozo dry-fit: ${report.failurePolicy.reasons.join(' ')}\n`)
    return EXIT.findings
  } catch (error) {
    if (!(error instanceof AuditInputError)) throw error
    return fail(io, 'hozo dry-fit', error, argv)
  }
}

/** The `{ log, error }` shape the TypeScript commands write through. */
const lines = (io) => ({
  log: (message) => io.stdout.write(`${message}\n`),
  error: (message) => io.stderr.write(`${message}\n`),
})

async function manifest(argv, io) {
  const { runManifestCli } = await import('@hozo/compiler/manifest/cli')
  return runManifestCli(argv, process.cwd(), lines(io), 'hozo manifest')
}

async function links(argv, io) {
  let command
  try {
    command = await import('@hozo/navigation/verification/cli')
  } catch (error) {
    if (error?.code !== 'ERR_MODULE_NOT_FOUND' || !/@hozo\/navigation/.test(error.message))
      throw error
    return fail(
      io,
      'hozo links',
      new CliError(
        '@hozo/navigation is not installed; links are generated from its config',
        'missing-package',
      ),
      argv,
    )
  }
  return command.runVerificationCli(argv, process.cwd(), lines(io), 'hozo links')
}

async function explain(argv, io) {
  const { runExplain } = await import('./explain.mjs')
  const { exit, error } = runExplain(argv, io)
  return error ? fail(io, 'hozo explain', new CliError(error.message, error.code), argv) : exit
}

async function square(argv, io) {
  const { runSquare } = await import('./square.mjs')
  const { exit, error } = await runSquare(argv, io)
  return error ? fail(io, 'hozo square', new CliError(error.message, error.code), argv) : exit
}

async function a11yReport(argv, io) {
  const { runA11yReport } = await import('./a11y-report.mjs')
  const { exit, error, reported } = runA11yReport(argv, io)
  if (!error) return exit
  // A `not-assessed` input (such as `square --setup`) still renders its report
  // on stdout; only the stderr line is left to say alongside exit 2.
  if (reported) {
    io.stderr.write(`hozo a11y-report: ${error.message} [${error.code}]\n`)
    return exit
  }
  return fail(io, 'hozo a11y-report', new CliError(error.message, error.code), argv)
}

async function show(argv, io) {
  const { runShow } = await import('./show.mjs')
  const { exit, error } = await runShow(argv, io)
  return error ? fail(io, 'hozo show', new CliError(error.message, error.code), argv) : exit
}

async function widget(argv, io) {
  const { runWidget } = await import('./widget.mjs')
  const { exit, error } = await runWidget(argv, io)
  return error ? fail(io, 'hozo widget', new CliError(error.message, error.code), argv) : exit
}

async function init(argv, io) {
  const { runInit } = await import('./init.mjs')
  const { exit, error } = await runInit(argv, io)
  return error ? fail(io, 'hozo init', new CliError(error.message, error.code), argv) : exit
}

async function add(argv, io) {
  const { runAdd } = await import('./add.mjs')
  const { exit, error, reported } = await runAdd(argv, io)
  if (!error) return exit
  // `--update` refusing an edited copy has already printed its report, the
  // JSON one included; only the stderr line is left to say.
  if (reported) {
    io.stderr.write(`hozo add: ${error.message} [${error.code}]\n`)
    return exit
  }
  return fail(io, 'hozo add', new CliError(error.message, error.code), argv)
}

async function spec(argv, io) {
  const { runSpec } = await import('./spec.mjs')
  const { exit, error } = await runSpec(argv, io)
  return error ? fail(io, 'hozo spec', new CliError(error.message, error.code), argv) : exit
}

async function mcp(argv, io) {
  const { runMcp } = await import('./mcp.mjs')
  const { exit, error } = await runMcp(argv, io)
  return error ? fail(io, 'hozo mcp', new CliError(error.message, error.code), argv) : exit
}

/** Run `hozo` with `argv` (no `node`, no script path). Resolves to the exit code. */
export async function run(argv, io = { stdout: process.stdout, stderr: process.stderr }) {
  const [first, ...rest] = argv
  if (first === undefined || first === '--help' || first === '-h') {
    io.stdout.write(help())
    return EXIT.passed
  }
  if (first === '--version') {
    io.stdout.write(`${version()}\n`)
    return EXIT.passed
  }
  const name = ALIASES[first] ?? first
  const command = COMMANDS[name]
  if (command) return command.run(rest, io)
  const error = RESERVED.includes(first)
    ? new CliError(`\`${first}\` is reserved for a later release (RFC 011 §7)`, 'reserved-command')
    : first.startsWith('-')
      ? new CliError(`Unknown option ${first}; use --help for usage`, 'unknown-option')
      : new CliError(`Unknown command ${first}; use --help for the list`, 'unknown-command')
  return fail(io, 'hozo', error, argv)
}
