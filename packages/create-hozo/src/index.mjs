import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_DIRECTORY,
  DEFAULT_TEMPLATE,
  findTemplate,
  TEMPLATE_NAMES,
  TEMPLATES,
  TEMPLATES_ROOT,
} from './templates.mjs'

export { DEFAULT_DIRECTORY, DEFAULT_TEMPLATE, TEMPLATE_NAMES, TEMPLATES, TEMPLATES_ROOT }

const PACKAGE_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun'])
const PACKAGE_JSON_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'package.json',
)

export class CreateHozoError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'CreateHozoError'
    this.code = code
  }
}

export function readPackageVersion() {
  return JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8')).version
}

/**
 * Derive a valid lowercase npm package name from a target directory basename.
 */
export function sanitizePackageName(input) {
  const cleaned = String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/^[._]+/, '')
    .replace(/[^a-z0-9-~._]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || DEFAULT_DIRECTORY
}

/**
 * Derive a valid lowercase alphanumeric URL scheme for Expo's `app.json`.
 */
function sanitizeExpoScheme(packageName) {
  const cleaned = packageName.toLowerCase().replace(/[^a-z0-9]/g, '')
  return /^[a-z]/.test(cleaned) ? cleaned : `hozo${cleaned || 'app'}`
}

/**
 * Detect the invoking package manager from an `npm_config_user_agent` string.
 */
export function detectPackageManager(userAgent) {
  const ua = String(userAgent ?? '').toLowerCase()
  if (ua.startsWith('pnpm/')) return 'pnpm'
  if (ua.startsWith('yarn/')) return 'yarn'
  if (ua.startsWith('bun/')) return 'bun'
  return 'npm'
}

export function formatHelp() {
  const lines = [
    'Usage: create-hozo [directory] [options]',
    '       npm create hozo@latest [directory] [-- options]',
    '',
    'Options:',
    `  -t, --template <name>   Template (${TEMPLATE_NAMES.join(', ')})`,
    '      --pm <name>         Package manager (npm, pnpm, yarn, bun)',
    '      --install           Install dependencies after scaffolding (default)',
    '      --no-install        Skip installing dependencies',
    '      --force             Allow writing into a non-empty directory',
    '  -y, --yes               Use defaults (hozo-app, vite) without prompting',
    '      --format <fmt>      Output format: text (default) or json',
    '      --list-templates    List available templates and exit',
    '  -h, --help              Show this help message',
    '  -v, --version           Print version and exit',
    '',
    'Templates:',
    ...TEMPLATES.map(
      (entry) => `  ${entry.name.padEnd(16)} ${entry.platforms.padEnd(19)} ${entry.description}`,
    ),
  ]
  return `${lines.join('\n')}\n`
}

function readFlagValue(argv, index, flag) {
  const value = argv[index + 1]
  if (value === undefined || value.startsWith('-')) {
    throw new CreateHozoError('missing-option-value', `${flag} requires a value`)
  }
  return value
}

export function parseArgs(argv) {
  const parsed = {
    directory: undefined,
    template: undefined,
    pm: undefined,
    install: true,
    force: false,
    yes: false,
    format: 'text',
    listTemplates: false,
    help: false,
    version: false,
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--') continue
    if (arg === '-h' || arg === '--help') {
      parsed.help = true
    } else if (arg === '-v' || arg === '--version') {
      parsed.version = true
    } else if (arg === '-y' || arg === '--yes') {
      parsed.yes = true
    } else if (arg === '--force') {
      parsed.force = true
    } else if (arg === '--install') {
      parsed.install = true
    } else if (arg === '--no-install') {
      parsed.install = false
    } else if (arg === '--list-templates') {
      parsed.listTemplates = true
    } else if (arg === '-t' || arg === '--template') {
      parsed.template = readFlagValue(argv, i, arg)
      i += 1
    } else if (arg.startsWith('--template=')) {
      parsed.template = arg.slice('--template='.length)
    } else if (arg === '--pm') {
      parsed.pm = readFlagValue(argv, i, arg)
      i += 1
    } else if (arg.startsWith('--pm=')) {
      parsed.pm = arg.slice('--pm='.length)
    } else if (arg === '--format') {
      parsed.format = readFlagValue(argv, i, arg)
      i += 1
    } else if (arg.startsWith('--format=')) {
      parsed.format = arg.slice('--format='.length)
    } else if (arg.startsWith('-')) {
      throw new CreateHozoError('unknown-option', `Unknown option: ${arg}`)
    } else if (parsed.directory === undefined) {
      parsed.directory = arg
    } else {
      throw new CreateHozoError('unexpected-argument', `Unexpected argument: ${arg}`)
    }
  }

  if (parsed.format !== 'text' && parsed.format !== 'json') {
    throw new CreateHozoError(
      'invalid-format',
      `Invalid --format value "${parsed.format}"; expected "text" or "json"`,
    )
  }
  if (parsed.pm !== undefined && !PACKAGE_MANAGERS.has(parsed.pm)) {
    throw new CreateHozoError(
      'invalid-pm',
      `Invalid --pm value "${parsed.pm}"; expected one of: ${[...PACKAGE_MANAGERS].join(', ')}`,
    )
  }
  return parsed
}

/**
 * Validate whether `targetDir` can be scaffolded into.
 *
 * Non-existent, empty, and `.git`-only directories are accepted by default.
 * Any other non-empty directory requires `--force` (and `--force` overwrites
 * matching paths without deleting `.git` or unrelated files).
 */
export function validateTargetDirectory(targetDir, { force = false } = {}) {
  if (!existsSync(targetDir)) return
  const stats = statSync(targetDir)
  if (!stats.isDirectory()) {
    throw new CreateHozoError(
      'not-a-directory',
      `Target path exists and is not a directory: ${targetDir}`,
    )
  }
  const entries = readdirSync(targetDir)
  const conflicting = entries.filter((name) => name !== '.git')
  if (conflicting.length > 0 && !force) {
    const preview = conflicting.slice(0, 5).join(', ')
    const suffix = conflicting.length > 5 ? ` (+${conflicting.length - 5} more)` : ''
    throw new CreateHozoError(
      'directory-not-empty',
      `Target directory is not empty (${preview}${suffix}). Pass --force to write into it without deleting unrelated files.`,
    )
  }
}

function copyTemplateFiles({ sourceDir, targetDir, packageName, template, rootTargetDir, files }) {
  mkdirSync(targetDir, { recursive: true })
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const srcPath = path.join(sourceDir, entry.name)
    if (entry.isDirectory()) {
      copyTemplateFiles({
        sourceDir: srcPath,
        targetDir: path.join(targetDir, entry.name),
        packageName,
        template,
        rootTargetDir,
        files,
      })
      continue
    }
    const outName = entry.name === '_gitignore' ? '.gitignore' : entry.name
    const outPath = path.join(targetDir, outName)
    const relative = path.relative(rootTargetDir, outPath).replaceAll('\\', '/')

    if (relative === 'package.json') {
      const manifest = JSON.parse(readFileSync(srcPath, 'utf8'))
      manifest.name = packageName
      delete manifest.stackblitz
      writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`)
    } else if (template === 'expo' && relative === 'app.json') {
      const appJson = JSON.parse(readFileSync(srcPath, 'utf8'))
      if (appJson.expo && typeof appJson.expo === 'object') {
        appJson.expo.name = packageName
        appJson.expo.slug = packageName
        if (typeof appJson.expo.scheme === 'string') {
          appJson.expo.scheme = sanitizeExpoScheme(packageName)
        }
      }
      writeFileSync(outPath, `${JSON.stringify(appJson, null, 2)}\n`)
    } else {
      copyFileSync(srcPath, outPath)
    }
    files.push(relative)
  }
}

export function scaffoldProject({
  targetDir,
  template,
  force = false,
  templatesRoot = TEMPLATES_ROOT,
}) {
  const spec = findTemplate(template)
  if (!spec) {
    throw new CreateHozoError(
      'unknown-template',
      `Unknown template "${template}". Available templates: ${TEMPLATE_NAMES.join(', ')}`,
    )
  }
  const sourceDir = path.join(templatesRoot, spec.name)
  if (!existsSync(sourceDir)) {
    throw new CreateHozoError(
      'missing-template-source',
      `Bundled template "${spec.name}" is missing at ${sourceDir}`,
    )
  }
  const resolvedTarget = path.resolve(targetDir)
  validateTargetDirectory(resolvedTarget, { force })

  const packageName = sanitizePackageName(path.basename(resolvedTarget))
  const files = []
  copyTemplateFiles({
    sourceDir,
    targetDir: resolvedTarget,
    packageName,
    template: spec.name,
    rootTargetDir: resolvedTarget,
    files,
  })
  files.sort()

  return {
    directory: resolvedTarget,
    packageName,
    template: spec.name,
    files,
  }
}

function runCommandPrefix(pm) {
  if (pm === 'pnpm') return 'pnpm'
  if (pm === 'yarn') return 'yarn'
  if (pm === 'bun') return 'bun run'
  return 'npm run'
}

export function formatNextSteps({
  directory,
  cwd = process.cwd(),
  template,
  packageManager,
  installed,
}) {
  const steps = []
  const relative = path.relative(cwd, directory)
  if (relative && relative !== '.') {
    steps.push(`cd ${relative.includes(' ') ? `"${relative}"` : relative}`)
  }
  if (!installed) {
    steps.push(`${packageManager} install`)
  }
  const spec = findTemplate(template)
  const run = runCommandPrefix(packageManager)
  if (spec?.name === 'expo') {
    steps.push(`${run} start`)
  } else {
    steps.push(`${run} ${spec?.devScript ?? 'dev'}`)
  }
  return steps
}

function defaultInstallRunner(pm, cwd) {
  const args = ['install']
  const result =
    process.platform === 'win32'
      ? spawnSync(`${pm} install`, { cwd, stdio: 'inherit', shell: true })
      : spawnSync(pm, args, { cwd, stdio: 'inherit' })
  if (result.error) {
    throw new CreateHozoError(
      'install-failed',
      `Failed to run "${pm} install": ${result.error.message}`,
    )
  }
  if (result.status !== 0) {
    throw new CreateHozoError(
      'install-failed',
      `"${pm} install" exited with status ${result.status ?? 1}`,
    )
  }
}

async function defaultPrompt({ directory, template, stdin, stdout }) {
  const rl = createInterface({ input: stdin, output: stdout })
  try {
    let chosenDirectory = directory
    if (!chosenDirectory) {
      const answer = (await rl.question(`Project directory (${DEFAULT_DIRECTORY}): `)).trim()
      chosenDirectory = answer || DEFAULT_DIRECTORY
    }
    let chosenTemplate = template
    if (!chosenTemplate) {
      stdout.write('\nChoose a template:\n')
      TEMPLATES.forEach((entry, index) => {
        stdout.write(
          `  ${index + 1}) ${entry.name.padEnd(15)} ${entry.platforms.padEnd(18)} ${entry.description}\n`,
        )
      })
      const answer = (
        await rl.question(`Template (1-${TEMPLATES.length} or name) [${DEFAULT_TEMPLATE}]: `)
      ).trim()
      if (!answer) {
        chosenTemplate = DEFAULT_TEMPLATE
      } else if (/^\d+$/.test(answer)) {
        const picked = TEMPLATES[Number(answer) - 1]
        chosenTemplate = picked ? picked.name : answer
      } else {
        chosenTemplate = answer
      }
    }
    return { directory: chosenDirectory, template: chosenTemplate }
  } finally {
    rl.close()
  }
}

export async function runCreate(
  argv,
  {
    cwd = process.cwd(),
    env = process.env,
    stdin = process.stdin,
    stdout = process.stdout,
    stderr = process.stderr,
    isTTY = Boolean(stdin?.isTTY && stdout?.isTTY),
    templatesRoot = TEMPLATES_ROOT,
    installRunner = defaultInstallRunner,
    promptFn = defaultPrompt,
  } = {},
) {
  let format = 'text'
  try {
    // Detect `--format json` early so even flag parse errors emit JSON when requested.
    const fmtIndex = argv.indexOf('--format')
    if (fmtIndex !== -1 && argv[fmtIndex + 1] === 'json') format = 'json'
    if (argv.includes('--format=json')) format = 'json'

    const args = parseArgs(argv)
    format = args.format

    if (args.help) {
      stdout.write(formatHelp())
      return 0
    }
    if (args.version) {
      stdout.write(`${readPackageVersion()}\n`)
      return 0
    }
    if (args.listTemplates) {
      if (format === 'json') {
        stdout.write(`${JSON.stringify({ schemaVersion: 1, templates: TEMPLATES }, null, 2)}\n`)
      } else {
        for (const entry of TEMPLATES) {
          stdout.write(
            `${entry.name.padEnd(16)} ${entry.platforms.padEnd(19)} ${entry.description}\n`,
          )
        }
      }
      return 0
    }

    let directory = args.directory
    let template = args.template

    if (args.yes) {
      directory ??= DEFAULT_DIRECTORY
      template ??= DEFAULT_TEMPLATE
    } else if (!directory || !template) {
      if (isTTY && format !== 'json') {
        const answers = await promptFn({ directory, template, stdin, stdout })
        directory = answers.directory
        template = answers.template
      } else if (!directory) {
        throw new CreateHozoError(
          'missing-directory',
          `Missing target directory in non-interactive mode. Pass a directory (for example: create-hozo my-app --template ${DEFAULT_TEMPLATE}) or --yes.`,
        )
      } else {
        throw new CreateHozoError(
          'missing-template',
          `Missing --template in non-interactive mode. Pass --template <name> (${TEMPLATE_NAMES.join(', ')}) or --yes.`,
        )
      }
    }

    const packageManager = args.pm ?? detectPackageManager(env.npm_config_user_agent)
    const targetDir = path.resolve(cwd, directory)
    const result = scaffoldProject({
      targetDir,
      template,
      force: args.force,
      templatesRoot,
    })

    if (args.install) {
      installRunner(packageManager, result.directory)
    }

    const nextSteps = formatNextSteps({
      directory: result.directory,
      cwd,
      template: result.template,
      packageManager,
      installed: args.install,
    })

    if (format === 'json') {
      stdout.write(
        `${JSON.stringify(
          {
            schemaVersion: 1,
            directory: result.directory,
            packageName: result.packageName,
            template: result.template,
            packageManager,
            installed: args.install,
            files: result.files,
            nextSteps,
          },
          null,
          2,
        )}\n`,
      )
    } else {
      stdout.write(`\nCreated ${result.packageName} (${result.template}) in ${result.directory}\n`)
      stdout.write('\nNext steps:\n')
      for (const step of nextSteps) {
        stdout.write(`  ${step}\n`)
      }
    }
    return 0
  } catch (error) {
    const code = error instanceof CreateHozoError ? error.code : 'unexpected-error'
    const message = error instanceof Error ? error.message : String(error)
    if (format === 'json') {
      stdout.write(`${JSON.stringify({ error: { code, message } }, null, 2)}\n`)
    } else {
      stderr.write(`create-hozo (${code}): ${message}\n`)
    }
    return 2
  }
}
