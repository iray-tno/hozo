import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  CreateHozoError,
  detectPackageManager,
  parseArgs,
  readPackageVersion,
  runCreate,
  sanitizePackageName,
  scaffoldProject,
  TEMPLATE_NAMES,
  TEMPLATES_ROOT,
} from './index.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const rootTemplatesDir = path.join(repoRoot, 'templates')
const cliPath = fileURLToPath(new URL('./cli.mjs', import.meta.url))

function makeTempDir(prefix = 'create-hozo-test-') {
  return mkdtempSync(path.join(tmpdir(), prefix))
}

function captureStreams() {
  let out = ''
  let err = ''
  return {
    stdout: { write: (chunk) => (out += String(chunk)) },
    stderr: { write: (chunk) => (err += String(chunk)) },
    getOut: () => out,
    getErr: () => err,
  }
}

function listFilesRecursive(dir, rootDir = dir) {
  const result = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (
        ['node_modules', '.next', 'dist', '.expo', '.output', '.turbo', '.hozo', '.git'].includes(
          entry.name,
        )
      ) {
        continue
      }
      result.push(...listFilesRecursive(full, rootDir))
    } else if (!entry.name.endsWith('.hozo.css')) {
      result.push(path.relative(rootDir, full).replaceAll('\\', '/'))
    }
  }
  return result.sort()
}

test('sanitizePackageName produces valid lowercase npm package names', () => {
  assert.equal(sanitizePackageName('my-app'), 'my-app')
  assert.equal(sanitizePackageName('My Cool App!'), 'my-cool-app')
  assert.equal(sanitizePackageName('.hidden_dir'), 'hidden_dir')
  assert.equal(sanitizePackageName('___'), 'hozo-app')
  assert.equal(sanitizePackageName(''), 'hozo-app')
})

test('detectPackageManager reads npm_config_user_agent and falls back to npm', () => {
  assert.equal(detectPackageManager('pnpm/11.21.0 npm/? node/v25.0.0'), 'pnpm')
  assert.equal(detectPackageManager('yarn/4.5.0 npm/? node/v25.0.0'), 'yarn')
  assert.equal(detectPackageManager('bun/1.2.0'), 'bun')
  assert.equal(detectPackageManager('npm/11.0.0 node/v25.0.0'), 'npm')
  assert.equal(detectPackageManager(undefined), 'npm')
})

test('parseArgs parses flags, aliases, and rejects unknown or invalid options', () => {
  const parsed = parseArgs([
    'my-app',
    '-t',
    'expo',
    '--pm=pnpm',
    '--no-install',
    '--force',
    '--format',
    'json',
  ])
  assert.deepEqual(parsed, {
    directory: 'my-app',
    template: 'expo',
    pm: 'pnpm',
    install: false,
    force: true,
    yes: false,
    format: 'json',
    listTemplates: false,
    help: false,
    version: false,
  })
  assert.throws(
    () => parseArgs(['--bogus']),
    (err) => err instanceof CreateHozoError && err.code === 'unknown-option',
  )
  assert.throws(
    () => parseArgs(['--format', 'yaml']),
    (err) => err instanceof CreateHozoError && err.code === 'invalid-format',
  )
  assert.throws(
    () => parseArgs(['--pm', 'pip']),
    (err) => err instanceof CreateHozoError && err.code === 'invalid-pm',
  )
  assert.throws(
    () => parseArgs(['--template']),
    (err) => err instanceof CreateHozoError && err.code === 'missing-option-value',
  )
})

test('bundled templates cover every root template byte-for-byte (with .gitignore -> _gitignore)', () => {
  const rootDirs = readdirSync(rootTemplatesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  assert.deepEqual([...TEMPLATE_NAMES].sort(), rootDirs)

  for (const name of rootDirs) {
    const srcDir = path.join(rootTemplatesDir, name)
    const bundledDir = path.join(TEMPLATES_ROOT, name)
    assert.ok(existsSync(bundledDir), `bundled template missing: ${name}`)

    const srcFiles = listFilesRecursive(srcDir)
    const bundledFiles = listFilesRecursive(bundledDir)
    const expectedBundled = srcFiles
      .map((rel) => rel.replace(/(^|\/)\.gitignore$/, '$1_gitignore'))
      .sort()
    assert.deepEqual(bundledFiles, expectedBundled, `file list mismatch for template ${name}`)

    for (const rel of srcFiles) {
      const bundledRel = rel.replace(/(^|\/)\.gitignore$/, '$1_gitignore')
      const srcBytes = readFileSync(path.join(srcDir, rel))
      const bundledBytes = readFileSync(path.join(bundledDir, bundledRel))
      assert.deepEqual(bundledBytes, srcBytes, `content drift in ${name}/${rel}`)
    }
  }
})

test('scaffoldProject transforms package.json, restores .gitignore, and updates Expo app.json', () => {
  const root = makeTempDir()
  try {
    const version = readPackageVersion()
    for (const template of TEMPLATE_NAMES) {
      const target = path.join(root, `Demo ${template}`)
      const result = scaffoldProject({ targetDir: target, template })
      assert.equal(result.template, template)
      assert.equal(result.packageName, `demo-${template}`)

      const manifest = JSON.parse(readFileSync(path.join(target, 'package.json'), 'utf8'))
      assert.equal(manifest.name, `demo-${template}`)
      assert.equal(manifest.stackblitz, undefined, `${template} should strip stackblitz`)
      for (const [dep, range] of Object.entries({
        ...manifest.dependencies,
        ...manifest.devDependencies,
      })) {
        if (dep.startsWith('@hozo/')) {
          assert.equal(range, `^${version}`, `${template} ${dep} version must match lockstep`)
        }
      }
      assert.equal(existsSync(path.join(target, '_gitignore')), false)
      if (existsSync(path.join(rootTemplatesDir, template, '.gitignore'))) {
        assert.equal(existsSync(path.join(target, '.gitignore')), true)
      }
      if (template === 'expo') {
        const appJson = JSON.parse(readFileSync(path.join(target, 'app.json'), 'utf8'))
        assert.equal(appJson.expo.name, 'demo-expo')
        assert.equal(appJson.expo.slug, 'demo-expo')
        assert.equal(appJson.expo.scheme, 'demoexpo')
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('directory safety: allows empty and .git-only, refuses non-empty without --force, preserves unrelated files with --force', () => {
  const root = makeTempDir()
  try {
    // 1. Existing `.git`-only directory is allowed without --force.
    const gitOnly = path.join(root, 'git-only-app')
    mkdirSync(path.join(gitOnly, '.git'), { recursive: true })
    writeFileSync(path.join(gitOnly, '.git', 'HEAD'), 'ref: refs/heads/main\n')
    scaffoldProject({ targetDir: gitOnly, template: 'vite' })
    assert.equal(readFileSync(path.join(gitOnly, '.git', 'HEAD'), 'utf8'), 'ref: refs/heads/main\n')
    assert.ok(existsSync(path.join(gitOnly, 'package.json')))

    // 2. Non-empty directory with other files is refused without --force.
    const nonEmpty = path.join(root, 'existing-app')
    mkdirSync(nonEmpty, { recursive: true })
    writeFileSync(path.join(nonEmpty, 'notes.txt'), 'keep me\n')
    assert.throws(
      () => scaffoldProject({ targetDir: nonEmpty, template: 'vite' }),
      (err) =>
        err instanceof CreateHozoError &&
        err.code === 'directory-not-empty' &&
        err.message.includes('notes.txt') &&
        err.message.includes('--force'),
    )

    // 3. With --force, matching files are written and unrelated files + .git stay intact.
    mkdirSync(path.join(nonEmpty, '.git'), { recursive: true })
    writeFileSync(path.join(nonEmpty, '.git', 'HEAD'), 'ref: refs/heads/main\n')
    scaffoldProject({ targetDir: nonEmpty, template: 'vite', force: true })
    assert.equal(readFileSync(path.join(nonEmpty, 'notes.txt'), 'utf8'), 'keep me\n')
    assert.equal(
      readFileSync(path.join(nonEmpty, '.git', 'HEAD'), 'utf8'),
      'ref: refs/heads/main\n',
    )
    assert.ok(existsSync(path.join(nonEmpty, 'package.json')))

    // 4. Existing regular file is always refused, even with --force.
    const regularFile = path.join(root, 'a-file')
    writeFileSync(regularFile, 'hello\n')
    assert.throws(
      () => scaffoldProject({ targetDir: regularFile, template: 'vite', force: true }),
      (err) => err instanceof CreateHozoError && err.code === 'not-a-directory',
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('runCreate handles non-TTY errors, --yes, --format json, --list-templates, and "." target', async () => {
  const root = makeTempDir()
  try {
    // Missing directory in non-TTY -> exit 2 + structured JSON error
    const missingDir = captureStreams()
    const code1 = await runCreate(['--format', 'json'], {
      cwd: root,
      isTTY: false,
      ...missingDir,
    })
    assert.equal(code1, 2)
    assert.equal(JSON.parse(missingDir.getOut()).error.code, 'missing-directory')

    // Missing template in non-TTY -> exit 2 + missing-template
    const missingTpl = captureStreams()
    const code2 = await runCreate(['my-app', '--format', 'json'], {
      cwd: root,
      isTTY: false,
      ...missingTpl,
    })
    assert.equal(code2, 2)
    assert.equal(JSON.parse(missingTpl.getOut()).error.code, 'missing-template')

    // --list-templates in JSON
    const listStreams = captureStreams()
    const codeList = await runCreate(['--list-templates', '--format', 'json'], {
      cwd: root,
      isTTY: false,
      ...listStreams,
    })
    assert.equal(codeList, 0)
    const listPayload = JSON.parse(listStreams.getOut())
    assert.equal(listPayload.schemaVersion, 1)
    assert.equal(listPayload.templates.length, TEMPLATE_NAMES.length)

    // --yes --no-install creates hozo-app with vite template
    const yesStreams = captureStreams()
    const codeYes = await runCreate(['--yes', '--no-install', '--format', 'json'], {
      cwd: root,
      env: { npm_config_user_agent: 'pnpm/11.21.0' },
      isTTY: false,
      ...yesStreams,
    })
    assert.equal(codeYes, 0)
    const yesPayload = JSON.parse(yesStreams.getOut())
    assert.equal(yesPayload.schemaVersion, 1)
    assert.equal(yesPayload.template, 'vite')
    assert.equal(yesPayload.packageName, 'hozo-app')
    assert.equal(yesPayload.packageManager, 'pnpm')
    assert.equal(yesPayload.installed, false)
    assert.ok(yesPayload.nextSteps.includes('pnpm install'))
    assert.ok(yesPayload.nextSteps.includes('pnpm dev'))

    // Scaffolding into `.` uses cwd basename
    const dotDir = path.join(root, 'My Dot Project')
    mkdirSync(dotDir, { recursive: true })
    const dotStreams = captureStreams()
    const installedCalls = []
    const codeDot = await runCreate(
      ['.', '--template', 'expo', '--pm', 'npm', '--format', 'json'],
      {
        cwd: dotDir,
        isTTY: false,
        installRunner: (pm, dir) => installedCalls.push({ pm, dir }),
        ...dotStreams,
      },
    )
    assert.equal(codeDot, 0)
    const dotPayload = JSON.parse(dotStreams.getOut())
    assert.equal(dotPayload.packageName, 'my-dot-project')
    assert.equal(dotPayload.installed, true)
    assert.deepEqual(installedCalls, [{ pm: 'npm', dir: dotDir }])
    assert.deepEqual(dotPayload.nextSteps, ['npm run start'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('runCreate prompts in interactive TTY mode and handles install failures cleanly', async () => {
  const root = makeTempDir()
  try {
    const streams = captureStreams()
    const code = await runCreate(['--no-install'], {
      cwd: root,
      isTTY: true,
      promptFn: async () => ({ directory: 'prompted-app', template: 'astro' }),
      ...streams,
    })
    assert.equal(code, 0)
    assert.match(streams.getOut(), /Created prompted-app \(astro\)/)
    assert.ok(existsSync(path.join(root, 'prompted-app', 'package.json')))

    const failStreams = captureStreams()
    const failCode = await runCreate(['fail-app', '--template', 'vite', '--format', 'json'], {
      cwd: root,
      isTTY: false,
      installRunner: () => {
        throw new CreateHozoError('install-failed', '"npm install" exited with status 1')
      },
      ...failStreams,
    })
    assert.equal(failCode, 2)
    assert.equal(JSON.parse(failStreams.getOut()).error.code, 'install-failed')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('cli.mjs runs end-to-end as a subprocess', () => {
  const version = execFileSync(process.execPath, [cliPath, '--version'], {
    encoding: 'utf8',
  }).trim()
  assert.equal(version, readPackageVersion())
  const help = execFileSync(process.execPath, [cliPath, '--help'], { encoding: 'utf8' })
  assert.match(help, /npm create hozo@latest/)
})
