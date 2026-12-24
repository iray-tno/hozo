// `hozo widget <file>`: emit standalone Apple SwiftUI (WidgetKit) and Android
// Jetpack Glance 1.1 source files from a strictly declarative Hozo TSX widget,
// using the project's Tailwind `@theme` tokens (including dark overrides).

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { checkCss } from './square-config.mjs'

export const SCHEMA_VERSION = 1

const help = `Usage: hozo widget <file> [options]

Compiles purely declarative Hozo widget components (\`props -> JSX\`, with typed
props and no React hooks or JS event handlers) into standalone Apple SwiftUI
(\`.swift\`) and/or Android Jetpack Glance 1.1 (\`.kt\`) source files.

The project's Tailwind \`@theme\` (including paired dark semantic tokens such as
\`bg-hozo-surface\` / \`text-hozo-ink\`) is read statically from \`--css\`, the
project's bundler config, or the standard stylesheet locations.

Options:
  --target <target>      swiftui, glance, or both (default: both)
  --out <dir>            Write generated files to <dir> instead of printing code
  --check                Verify files in --out match current output (exits 1 if stale)
  --package <name>       Kotlin package header for Glance output (default: com.hozo.widgets)
  --scaffold             Append opt-in WidgetKit (TimelineProvider/Widget) and
                         Jetpack Glance (GlanceAppWidget/Receiver) host wrappers
  --scaffold-kind <kind> Host wrapper shape: widget, app-intent, or live-activity
                         (implies --scaffold; app-intent and live-activity are SwiftUI-only)
  --families <list>      Comma-separated widget families for the host wrapper:
                         small, medium, large, extraLarge, accessoryCircular,
                         accessoryRectangular, accessoryInline (requires --scaffold)
  --css <file>           Stylesheet to read @theme tokens from, relative to the project
  --format text|json     Output format (default: text)
  --fail-on <level>      Exit 1 on diagnostics at or above: none, warning, or error
                         (default: error)
  --help                 Show this help`

const SEVERITY_RANK = { info: 0, warning: 1, error: 2 }
const FAIL_ON = { none: Number.POSITIVE_INFINITY, warning: 1, error: 2 }
export const VALID_TARGETS = ['swiftui', 'glance', 'both']
export const VALID_SCAFFOLD_KINDS = ['widget', 'app-intent', 'live-activity']
export const VALID_FAMILIES = [
  'small',
  'medium',
  'large',
  'extraLarge',
  'accessoryCircular',
  'accessoryRectangular',
  'accessoryInline',
]

class WidgetInputError extends Error {
  constructor(message, code) {
    super(message)
    this.code = code
  }
}

function parseArgs(argv) {
  const options = {
    target: 'both',
    packageName: 'com.hozo.widgets',
    scaffold: false,
    scaffoldKind: 'widget',
    families: [],
    check: false,
    format: 'text',
    failOn: 'error',
  }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--help' || argument === '-h') return { help: true }
    if (argument === '--scaffold') {
      options.scaffold = true
    } else if (argument === '--scaffold-kind') {
      const value = argv[++index]
      if (!VALID_SCAFFOLD_KINDS.includes(value))
        throw new WidgetInputError(
          `--scaffold-kind takes ${VALID_SCAFFOLD_KINDS.join(', ')}${value === undefined ? '' : `, got ${value}`}`,
          value === undefined ? 'missing-value' : 'invalid-option',
        )
      options.scaffold = true
      options.scaffoldKind = value
    } else if (argument === '--families') {
      const value = argv[++index]
      if (value === undefined || value.startsWith('-'))
        throw new WidgetInputError(
          `--families takes a comma-separated list of ${VALID_FAMILIES.join(', ')}`,
          'missing-value',
        )
      const parsed = value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
      if (parsed.length === 0)
        throw new WidgetInputError(
          `--families requires at least one of ${VALID_FAMILIES.join(', ')}`,
          'invalid-option',
        )
      for (const family of parsed) {
        if (!VALID_FAMILIES.includes(family))
          throw new WidgetInputError(
            `--families entries must be one of ${VALID_FAMILIES.join(', ')}, got ${family}`,
            'invalid-option',
          )
        if (!options.families.includes(family)) options.families.push(family)
      }
    } else if (argument === '--check') {
      options.check = true
    } else if (argument === '--target') {
      const value = argv[++index]
      if (!VALID_TARGETS.includes(value))
        throw new WidgetInputError(
          `--target takes ${VALID_TARGETS.join(', ')}${value === undefined ? '' : `, got ${value}`}`,
          value === undefined ? 'missing-value' : 'invalid-option',
        )
      options.target = value
    } else if (argument === '--out') {
      const value = argv[++index]
      if (value === undefined || value.startsWith('-'))
        throw new WidgetInputError('--out takes a directory', 'missing-value')
      options.out = value
    } else if (argument === '--package') {
      const value = argv[++index]
      if (value === undefined || value.startsWith('-'))
        throw new WidgetInputError('--package takes a Kotlin package name', 'missing-value')
      if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(value))
        throw new WidgetInputError(
          `--package must be a valid Kotlin package identifier, got ${value}`,
          'invalid-option',
        )
      options.packageName = value
    } else if (argument === '--css') {
      const value = argv[++index]
      if (value === undefined || value.startsWith('-'))
        throw new WidgetInputError('--css takes a stylesheet', 'missing-value')
      options.css = value
    } else if (argument === '--format' || argument === '--fail-on') {
      const value = argv[++index]
      const allowed = argument === '--format' ? ['text', 'json'] : Object.keys(FAIL_ON)
      if (!allowed.includes(value))
        throw new WidgetInputError(
          `${argument} takes ${allowed.join(', ')}${value === undefined ? '' : `, got ${value}`}`,
          value === undefined ? 'missing-value' : 'invalid-option',
        )
      options[argument === '--format' ? 'format' : 'failOn'] = value
    } else if (argument.startsWith('-')) {
      throw new WidgetInputError(
        `Unknown option ${argument}; use --help for usage`,
        'unknown-option',
      )
    } else if (options.file !== undefined) {
      throw new WidgetInputError(`Unexpected argument ${argument}`, 'unexpected-argument')
    } else {
      options.file = argument
    }
  }
  if (options.file === undefined)
    throw new WidgetInputError(
      'A widget source file is required; use --help for usage',
      'missing-file',
    )
  if (options.check && !options.out)
    throw new WidgetInputError('--check requires --out <dir>', 'invalid-option')
  if (options.families.length > 0 && !options.scaffold)
    throw new WidgetInputError(
      '--families requires --scaffold or --scaffold-kind',
      'invalid-option',
    )
  return options
}

/** The nearest directory at or above `directory` with a `package.json`. */
function projectOf(directory) {
  for (let current = directory; ; ) {
    if (existsSync(path.join(current, 'package.json'))) return current
    const parent = path.dirname(current)
    if (parent === current) return undefined
    current = parent
  }
}

async function projectTheme(project, css, cwd) {
  const { loadStaticProjectTheme } = await import('@hozo/tailwind')
  let named = css
  if (named === undefined && project) {
    try {
      named = checkCss(project, { names: new Set() }).css
    } catch {}
  }
  const baseDir = project ?? cwd
  if (!project && !named) return { status: 'absent', reason: 'No package.json above the file' }
  const loaded = await loadStaticProjectTheme(baseDir, named)
  if (loaded.theme.status === 'resolved')
    return {
      status: 'resolved',
      css: path.relative(baseDir, loaded.css.value).split(path.sep).join('/'),
      value: loaded.theme.value,
    }
  if (loaded.theme.status === 'absent') return { status: 'absent', reason: loaded.theme.reason }
  throw new WidgetInputError(`The theme could not be read: ${loaded.theme.reason}`, 'invalid-css')
}

function position(text, offset) {
  const before = text.slice(0, offset)
  const line = before.split('\n').length
  return { line, column: offset - (before.lastIndexOf('\n') + 1) + 1 }
}

const normalizeEol = (value) => value.replace(/\r\n/g, '\n')
const indent = (text) => text.replace(/^(?=.)/gm, '  ')

function formatTextReport(report, options) {
  const theme =
    report.theme.status === 'resolved'
      ? `theme: ${report.theme.css}`
      : `theme: Tailwind's default; ${report.theme.reason.replace(/\.$/, '')}`
  const lines = [`hozo widget: ${report.file} (${theme})`]

  if (report.files.length === 0) {
    lines.push('', 'No declarative widget components were found.')
  } else if (options.out) {
    lines.push('', options.check ? 'Checked files' : 'Emitted files')
    for (const file of report.files) {
      lines.push(`  [${file.status}] ${file.path} (${file.target}, ${file.componentName})`)
    }
  } else {
    for (const file of report.files) {
      lines.push(
        '',
        `${file.filename} (${file.target}, ${file.componentName} / ${file.dataTypeName})`,
        indent(file.code.trimEnd()),
      )
    }
  }

  lines.push('', 'Diagnostics')
  if (report.diagnostics.length === 0) {
    lines.push('  none')
  } else {
    for (const diagnostic of report.diagnostics) {
      lines.push(
        `  ${diagnostic.severity.padEnd(7)} ${diagnostic.line}:${diagnostic.column} ${diagnostic.code} (${diagnostic.target}, ${diagnostic.componentName})`,
        indent(indent(diagnostic.message)),
      )
    }
  }
  return `${lines.join('\n')}\n`
}

/**
 * Run `hozo widget`. Resolves to `{ exit, error? }`:
 * - `0`: emitted / checked cleanly
 * - `1`: diagnostics at or above `--fail-on`, missing/stale files under `--check`,
 *        or no declarative widget components in the file
 * - `2`: invalid invocation, unreadable file/theme, or unavailable compiler addon
 */
export async function runWidget(argv, io, cwd = process.cwd()) {
  let options
  try {
    options = parseArgs(argv)
  } catch (error) {
    if (!(error instanceof WidgetInputError)) throw error
    return { exit: 2, error }
  }
  if (options.help) {
    io.stdout.write(`${help}\n`)
    return { exit: 0 }
  }

  const file = path.resolve(cwd, options.file)
  if (!existsSync(file) || !statSync(file).isFile())
    return { exit: 2, error: { message: `Not a file: ${file}`, code: 'file-not-found' } }
  const source = readFileSync(file, 'utf8')
  const project = projectOf(path.dirname(file))

  let theme
  try {
    theme = await projectTheme(project, options.css, cwd)
  } catch (error) {
    if (!(error instanceof WidgetInputError)) throw error
    return { exit: 2, error }
  }

  let compiler
  try {
    const { createCompiler } = await import('@hozo/compiler')
    compiler = createCompiler(
      theme.status === 'resolved' ? { colors: [], ...theme.value, preflight: false } : undefined,
    )
  } catch (error) {
    return {
      exit: 2,
      error: {
        message: `@hozo/compiler could not load: ${String(error?.message ?? error).split('\n')[0]}`,
        code: 'compiler-unavailable',
      },
    }
  }

  const targets = options.target === 'both' ? ['swiftui', 'glance'] : [options.target]
  const outDir = options.out ? path.resolve(cwd, options.out) : undefined
  const files = []
  const diagnostics = []

  for (const target of targets) {
    const compiled = compiler.compileWidget(source, {
      target,
      ...(target === 'glance' ? { packageName: options.packageName } : {}),
      scaffold: options.scaffold,
      ...(options.scaffold ? { scaffoldKind: options.scaffoldKind } : {}),
      ...(options.families.length > 0 ? { families: options.families } : {}),
    })
    const ext = target === 'swiftui' ? '.swift' : '.kt'
    for (const component of compiled) {
      for (const diag of component.diagnostics) {
        diagnostics.push({
          code: diag.code,
          severity: diag.severity,
          message: diag.message,
          target,
          componentName: component.componentName,
          ...position(source, diag.spanStart),
        })
      }
      const filename = `${component.componentName}${ext}`
      const targetPath = outDir ? path.join(outDir, filename) : undefined
      files.push({
        target,
        componentName: component.componentName,
        dataTypeName: component.dataTypeName,
        propCount: component.propCount,
        imports: component.imports,
        filename,
        path: targetPath ? path.relative(cwd, targetPath).split(path.sep).join('/') : null,
        absolutePath: targetPath,
        code: component.code,
        status: 'printed',
      })
    }
  }

  diagnostics.sort(
    (a, b) => a.line - b.line || a.column - b.column || a.target.localeCompare(b.target),
  )

  const countedDiagnostics = diagnostics.filter(
    (d) => (SEVERITY_RANK[d.severity] ?? 0) >= FAIL_ON[options.failOn],
  ).length

  let staleCount = 0
  if (outDir && files.length > 0 && countedDiagnostics === 0) {
    if (options.check) {
      for (const entry of files) {
        if (!existsSync(entry.absolutePath)) {
          entry.status = 'missing'
          staleCount += 1
        } else {
          const existing = normalizeEol(readFileSync(entry.absolutePath, 'utf8'))
          const expected = normalizeEol(entry.code)
          if (existing === expected) {
            entry.status = 'current'
          } else {
            entry.status = 'stale'
            staleCount += 1
          }
        }
      }
    } else {
      mkdirSync(outDir, { recursive: true })
      for (const entry of files) {
        const expected = normalizeEol(entry.code)
        const existing = existsSync(entry.absolutePath)
          ? normalizeEol(readFileSync(entry.absolutePath, 'utf8'))
          : null
        if (existing === expected) {
          entry.status = 'unchanged'
        } else {
          writeFileSync(entry.absolutePath, expected, 'utf8')
          entry.status = 'written'
        }
      }
    }
  } else if (outDir) {
    for (const entry of files) {
      entry.status = 'skipped'
    }
  }

  const shown = (project ? path.relative(project, file) : file).split(path.sep).join('/')
  const report = {
    schemaVersion: SCHEMA_VERSION,
    file: shown,
    project: project ?? null,
    targets,
    scaffold: options.scaffold,
    ...(options.scaffold ? { scaffoldKind: options.scaffoldKind } : {}),
    ...(options.families.length > 0 ? { families: options.families } : {}),
    ...(targets.includes('glance') ? { packageName: options.packageName } : {}),
    theme:
      theme.status === 'resolved'
        ? { status: 'resolved', css: theme.css }
        : { status: 'default', reason: theme.reason },
    components: files.length / targets.length,
    files: files.map(({ absolutePath: _abs, ...rest }) => rest),
    diagnostics,
  }

  io.stdout.write(
    options.format === 'json'
      ? `${JSON.stringify(report, null, 2)}\n`
      : formatTextReport(report, options),
  )

  if (files.length === 0) {
    io.stderr.write(`hozo widget: no declarative widget components found in ${shown}.\n`)
    return { exit: 1 }
  }
  if (countedDiagnostics > 0) {
    io.stderr.write(
      `hozo widget: ${countedDiagnostics} diagnostic${countedDiagnostics === 1 ? '' : 's'} at or above ${options.failOn}.\n`,
    )
    return { exit: 1 }
  }
  if (staleCount > 0) {
    io.stderr.write(
      `hozo widget: ${staleCount} generated widget file${staleCount === 1 ? '' : 's'} missing or out of date.\n`,
    )
    return { exit: 1 }
  }
  return { exit: 0 }
}
