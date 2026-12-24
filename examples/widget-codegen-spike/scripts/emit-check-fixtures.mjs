// Emits standalone Jetpack Glance 1.1 (.kt) and/or SwiftUI WidgetKit (.swift)
// fixture files through the real `hozo widget` CLI and verifies `--check` drift
// before real native compilers (`gradle compileDebugKotlin` / `xcrun swiftc`)
// compile them.

import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = path.resolve(exampleRoot, '..', '..')
const cliBin = path.join(repoRoot, 'packages', 'cli', 'src', 'cli.mjs')

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--glance-out') out.glanceOut = path.resolve(argv[++i])
    else if (arg === '--swift-out') out.swiftOut = path.resolve(argv[++i])
    else throw new Error(`Unknown argument: ${arg}`)
  }
  if (!out.glanceOut && !out.swiftOut) {
    throw new Error('Pass --glance-out <dir> and/or --swift-out <dir>')
  }
  return out
}

function runHozoWidget(args) {
  const result = spawnSync(process.execPath, [cliBin, 'widget', ...args], {
    cwd: exampleRoot,
    encoding: 'utf8',
  })
  if (result.status !== 0) {
    throw new Error(
      `hozo widget ${args.join(' ')} failed (exit ${result.status}):\n${result.stdout}\n${result.stderr}`,
    )
  }
}

const { glanceOut, swiftOut } = parseArgs(process.argv.slice(2))

if (glanceOut) {
  rmSync(glanceOut, { recursive: true, force: true })
  mkdirSync(glanceOut, { recursive: true })
  const glanceCases = [
    [
      'src/status-widget.tsx',
      '--target',
      'glance',
      '--package',
      'dev.hozo.widgets',
      '--scaffold',
      '--families',
      'small,medium,large',
      '--out',
      glanceOut,
    ],
    [
      'src/themed-card-widget.tsx',
      '--target',
      'glance',
      '--package',
      'dev.hozo.widgets',
      '--css',
      'src/theme.css',
      '--scaffold',
      '--out',
      glanceOut,
    ],
    [
      'src/glance-features-widget.tsx',
      '--target',
      'glance',
      '--package',
      'dev.hozo.widgets',
      '--scaffold',
      '--out',
      glanceOut,
    ],
    [
      'src/interactive-widget.tsx',
      '--target',
      'glance',
      '--package',
      'dev.hozo.widgets',
      '--scaffold',
      '--out',
      glanceOut,
    ],
  ]
  for (const args of glanceCases) {
    runHozoWidget(args)
    runHozoWidget([...args, '--check'])
  }
  console.log(
    `Emitted & verified ${glanceCases.length} Jetpack Glance 1.1 fixtures in ${glanceOut}`,
  )
}

if (swiftOut) {
  rmSync(swiftOut, { recursive: true, force: true })
  mkdirSync(swiftOut, { recursive: true })
  const swiftCases = [
    [
      'src/status-widget.tsx',
      '--target',
      'swiftui',
      '--scaffold',
      '--families',
      'small,medium,large',
      '--out',
      swiftOut,
    ],
    [
      'src/rich-swiftui-widget.tsx',
      '--target',
      'swiftui',
      '--scaffold-kind',
      'live-activity',
      '--out',
      swiftOut,
    ],
    [
      'src/themed-card-widget.tsx',
      '--target',
      'swiftui',
      '--css',
      'src/theme.css',
      '--scaffold-kind',
      'app-intent',
      '--families',
      'small,medium,accessoryRectangular',
      '--out',
      swiftOut,
    ],
    [
      'src/interactive-widget.tsx',
      '--target',
      'swiftui',
      '--scaffold',
      '--families',
      'small,medium',
      '--out',
      swiftOut,
    ],
  ]
  for (const args of swiftCases) {
    runHozoWidget(args)
    runHozoWidget([...args, '--check'])
  }
  console.log(`Emitted & verified ${swiftCases.length} SwiftUI WidgetKit fixtures in ${swiftOut}`)
}
