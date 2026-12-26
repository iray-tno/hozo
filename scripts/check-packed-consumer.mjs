// A release-shaped consumer, not a workspace build. Local Hozo tarballs
// stand in for the not-yet-published version; everything else is installed
// normally. No aliases, NODE_PATH, copied development addon or repo imports
// may rescue the application. Logs and failures belong in the evidence too.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  hostTarget,
  NATIVE_TARGETS,
  publishManifest,
  WASI_TARGET,
} from '../packages/compiler/src/native-targets.ts'
import { copyDashboard } from './copy-dashboard.mjs'
import {
  BUILT_GUIDES,
  readGuide,
  readNativeTutorial,
  readTutorial,
  TUTORIAL_STARTER,
} from './guide-snippets.mjs'
import { PACKAGE_NAMES, tarballSlugFor } from './package-metadata.mjs'
import {
  addDeviceScreen,
  driveDashboard,
  driveExpoWeb,
  packedManifest,
  prepareExpoTemplate,
} from './packed-expo.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const fixtureRoot = path.join(root, 'scripts/fixtures/packed-consumer')
const slash = (value) => value.replaceAll('\\', '/')
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))

// Opt-in domains do not enter core's dependency closure. They still need
// an installed-package check before their first release.
export const WEB_CONSUMER_PACKAGES = [
  'core',
  'compiler',
  'vite',
  'ui',
  'three',
  'media',
  'webview',
  'a2ui',
  // What `@hozo/a2ui/basic` draws its icons with.
  'svg',
]

function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name)
    return entry.isDirectory() ? filesUnder(file) : [file]
  })
}

function fixtureHash(directory) {
  const hash = createHash('sha256')
  function visit(at, relative = '') {
    for (const entry of readdirSync(at, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const name = `${relative}/${entry.name}`
      if (entry.isDirectory()) visit(path.join(at, entry.name), name)
      else
        hash
          .update(name)
          .update('\0')
          .update(readFileSync(path.join(at, entry.name)))
    }
  }
  visit(directory)
  return hash.digest('hex')
}

export function consumerClosure(names, manifests) {
  const found = new Set()
  function visit(name) {
    if (found.has(name)) return
    const manifest = manifests.get(name)
    if (!manifest || manifest.private) throw new Error(`${name} is not an installable package`)
    found.add(name)
    for (const dependency of Object.keys(manifest.dependencies ?? {})) {
      if (dependency.startsWith('@hozo/')) visit(dependency.slice('@hozo/'.length))
    }
  }
  for (const name of names) visit(name)
  return [...found].sort()
}

export function consumerEnvironment(environment) {
  const clean = { ...environment }
  for (const key of Object.keys(clean)) {
    if (['HOZO_NATIVE_BINDING', 'NODE_PATH', 'NODE_OPTIONS'].includes(key.toUpperCase()))
      delete clean[key]
  }
  return clean
}

function pnpmCommand(args) {
  if (process.platform !== 'win32') return ['pnpm', args]
  const shim = execFileSync('where.exe', ['pnpm.cmd'], { encoding: 'utf8' })
    .trim()
    .split(/\r?\n/)[0]
  return [
    process.execPath,
    [path.join(path.dirname(shim), 'node_modules/pnpm/bin/pnpm.mjs'), ...args],
  ]
}

function installedVersion(from, name) {
  // Peers are direct dependencies in these workspaces. Read their installed
  // metadata, even when an exports map hides it or there is no JS entry
  // (@types/react); the application's imports still use normal resolution.
  const manifest = json(path.join(root, from, 'node_modules', name, 'package.json'))
  assert.equal(manifest.name, name)
  return manifest.version
}

// What a guide installs by name, pinned to the version this repository
// already builds against, so the guide is tested against a known tree.
const GUIDE_VERSION_SOURCES = [
  'packages/core',
  'packages/vite',
  'examples/astro-demo',
  'examples/login-demo',
]
function guideVersion(name) {
  const from = GUIDE_VERSION_SOURCES.find((directory) =>
    existsSync(path.join(root, directory, 'node_modules', name, 'package.json')),
  )
  assert.ok(from, `no workspace package installs ${name}, so the guide's version cannot be pinned`)
  return installedVersion(from, name)
}

// The packages each guide's starter already has, and how it builds.
export const GUIDE_STARTERS = {
  vite: { packages: ['react', 'react-dom', 'vite', '@vitejs/plugin-react'], build: 'vite' },
  astro: { packages: ['astro'], build: 'astro' },
}

export function workspaceYaml(tarballs, { wasi = false } = {}) {
  return [
    'nodeLinker: isolated',
    'autoInstallPeers: false',
    'strictPeerDependencies: false',
    // What a WebContainer user does to get the WASI binding: pnpm installs
    // an optional package only for the architectures listed. `current` stays
    // so Vite's own bundler keeps its native binding; this run is about
    // Hozo's, not rolldown's.
    ...(wasi ? ['supportedArchitectures:', '  cpu:', '    - current', '    - wasm32'] : []),
    'overrides:',
    ...Object.entries(tarballs).map(([name, spec]) => `  '${name}': '${spec}'`),
    // And no native compiler package can rescue the build: `-` removes the
    // dependency, so the loader has nothing to try before WebAssembly.
    ...(wasi ? NATIVE_TARGETS.map((target) => `  '${target.packageName}': '-'`) : []),
    '',
  ].join('\n')
}

/** Rewrite a scaffolded app's `@hozo/*` ranges to local tarballs and add workspace overrides. */
export function prepareScaffoldedApp(app, tarballs, workspace) {
  const file = path.join(app, 'package.json')
  const manifest = packedManifest(JSON.parse(readFileSync(file, 'utf8')), tarballs)
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  writeFileSync(path.join(app, 'pnpm-workspace.yaml'), workspace)
}

/** What a guide's build has to contain for the guide to be telling the truth. */
export function guideOutputProblems(files) {
  const text = files.map(({ content }) => content).join('\n')
  const problems = []
  // Static HTML from Astro; `jsx(`h1`, ...)` from Vite, which quotes with backticks.
  if (!/<h1 class="hozo-|["'`]h1["'`]/.test(text))
    problems.push('the Heading did not lower to an <h1>')
  if (!text.includes('oklch(62% .19 258)'))
    problems.push("the theme's --color-brand never reached the CSS: `css` was not read")
  if (
    files.some(
      ({ file, content }) => file.endsWith('.js') && /from\s*["']@hozo\/core["']/.test(content),
    )
  )
    problems.push('a client chunk still imports @hozo/core')
  return problems
}

/** What the tutorial's finished page has to contain for the tutorial to be telling the truth. */
export function tutorialOutputProblems(files) {
  const text = files.map(({ content }) => content).join('\n')
  const problems = []
  // `jsx("h1", ...)` from Vite; the quote varies with the minifier.
  for (const tag of ['header', 'main', 'h1', 'section', 'table', 'th']) {
    if (!new RegExp(`["'\`]${tag}["'\`]`).test(text))
      problems.push(`no <${tag}>: a primitive the tutorial names did not lower`)
  }
  if (!text.includes('Revenue by month, online and in store'))
    problems.push("the chart's accessibilityLabel is not in the page")
  return problems
}

async function main() {
  // `--wasi`: the Vite guide alone, on the WebAssembly binding alone, as a
  // StackBlitz WebContainer would install it (#1094). POSIX hosts only: the
  // WASI sandbox does not resolve Windows paths.
  const wasi = process.argv.includes('--wasi')
  const artifacts = path.join(root, 'artifacts/packed-consumer')
  mkdirSync(artifacts, { recursive: true })
  const output = mkdtempSync(path.join(artifacts, 'run-'))
  const work = mkdtempSync(path.join(tmpdir(), 'hozo-packed-consumer-'))
  assert.ok(!path.resolve(work).startsWith(path.resolve(root)))
  const evidence = {
    passed: false,
    onlyExpo: process.argv.includes('--only-expo'),
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    dirty: execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim(),
    runnerSha256: createHash('sha256')
      .update(readFileSync(fileURLToPath(import.meta.url)))
      .digest('hex'),
    fixtureSha256: fixtureHash(fixtureRoot),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    work,
    startedAt: new Date().toISOString(),
    checks: [],
    packages: [],
    wasi,
    scope: wasi
      ? 'Local release tarballs with the WASI compiler binding as the only one installable (pnpm supportedArchitectures cpu: wasm32); the Vite getting-started guide built as written, and the binding that compiled it identified. Not a WebContainer itself, and not the other apps or guides.'
      : 'Local release tarballs; compiler execution, SSR, Vite browser interaction, Next.js UI and CSS on both bundlers, Android/iOS Metro, Android autolink/codegen, the Vite and Astro getting-started guides built as written, the tutorial built after each step, `hozo init --write` over the Vite starter, `create-hozo` scaffolding Vite and Expo from its packed tarball, and the Expo app tested, exported for three platforms and used on the Web. Not registry authentication, Gradle compilation or device rendering.',
  }
  const env = { ...consumerEnvironment(process.env), EXPO_NO_TELEMETRY: '1' }
  const save = () =>
    writeFileSync(path.join(output, 'evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`)
  function command(name, executable, args, cwd, timeout = 300_000) {
    console.log(`[packed-consumer] ${name}`)
    const result = spawnSync(executable, args, {
      cwd,
      env,
      encoding: 'utf8',
      timeout,
      maxBuffer: 32 * 1024 * 1024,
    })
    writeFileSync(
      path.join(output, `${name}.log`),
      `${result.stdout ?? ''}\n${result.stderr ?? ''}\n${result.error ?? ''}`,
    )
    evidence.checks.push({
      name,
      passed: result.status === 0 && !result.error,
      exitCode: result.status,
      error: result.error ? String(result.error) : undefined,
    })
    save()
    assert.equal(
      result.status,
      0,
      `${name} failed: see ${path.join(output, `${name}.log`)}\n${result.stderr?.slice(-4000)}`,
    )
    assert.equal(result.error, undefined)
    return result.stdout
  }
  // `--only-expo` packs the packages and checks the Expo template alone.
  const onlyExpo = process.argv.includes('--only-expo')
  const skipped = wasi || onlyExpo
  const pnpm = (name, args, cwd) => command(name, ...pnpmCommand(args), cwd)
  save()
  console.log(`[packed-consumer] evidence: ${output}`)
  try {
    assert.ok(
      !(wasi && process.platform === 'win32'),
      'the WASI binding cannot resolve Windows paths',
    )
    const target = wasi
      ? WASI_TARGET
      : hostTarget(
          process.platform,
          process.arch,
          process.report?.getReport()?.header?.glibcVersionRuntime ? 'gnu' : 'musl',
        )
    assert.ok(target, 'no platform binding for this host')
    const bindingFile = wasi ? WASI_TARGET.wasm : 'hozo_napi.node'
    const bindingsAt = process.argv.indexOf('--bindings-dir')
    const bindings =
      bindingsAt === -1 ? path.join(output, 'bindings') : path.resolve(process.argv[bindingsAt + 1])
    if (bindingsAt === -1) {
      command(
        'build-platform-binding',
        process.execPath,
        ['packages/compiler/scripts/pack-native.mjs', '--target', target.triple, '--out', bindings],
        root,
      )
    }
    const binding = path.join(bindings, target.packageName.replace('@hozo/', ''))
    const bindingManifest = json(path.join(binding, 'package.json'))
    assert.equal(bindingManifest.name, target.packageName)
    const compilerManifest = json(path.join(root, 'packages/compiler/package.json'))
    assert.equal(bindingManifest.version, compilerManifest.version)
    evidence.binding = {
      name: target.packageName,
      version: bindingManifest.version,
      sha256: createHash('sha256')
        .update(readFileSync(path.join(binding, bindingFile)))
        .digest('hex'),
    }

    const names = PACKAGE_NAMES
    const manifests = new Map(
      names.map((name) => [name, json(path.join(root, 'packages', name, 'package.json'))]),
    )
    const selected = consumerClosure(
      // `cli` for `hozo init` over the Vite starter (RFC 013 step 5), and
      // `charts` for the tutorial. `a2ui` ships source that the Next.js
      // application type-checks with TypeScript 5.
      [
        ...WEB_CONSUMER_PACKAGES,
        'metro',
        'native',
        'behaviors',
        ...(wasi ? [] : ['cli', 'create-hozo', 'charts', 'next', 'a2ui', 'navigation']),
      ],
      manifests,
    )
    const tarballs = {}
    const tarballDir = path.join(output, 'tarballs')
    mkdirSync(tarballDir)
    for (const name of selected) {
      const manifest = manifests.get(name)
      const tarball = path.join(tarballDir, `${tarballSlugFor(name)}-${manifest.version}.tgz`)
      let directory = path.join(root, 'packages', name)
      if (name === 'compiler') {
        // Generate the publish manifest in a private staging copy; never
        // rewrite the contributor's compiler manifest or package metadata.
        directory = path.join(work, 'compiler-stage')
        mkdirSync(directory)
        for (const file of ['dist', 'src', 'LICENSE', 'README.md'])
          cpSync(path.join(root, 'packages/compiler', file), path.join(directory, file), {
            recursive: true,
          })
        writeFileSync(
          path.join(directory, 'package.json'),
          `${JSON.stringify(publishManifest(manifest, { wasi }), null, 2)}\n`,
        )
      }
      pnpm(`pack-${name}`, ['pack', '--out', tarball], directory)
      tarballs[manifest.name] = `file:${slash(tarball)}`
      evidence.packages.push({
        name: manifest.name,
        version: manifest.version,
        releaseListed: PACKAGE_NAMES.includes(name),
        sha256: createHash('sha256').update(readFileSync(tarball)).digest('hex'),
      })
    }
    const platformTarball = path.join(tarballDir, 'platform-binding.tgz')
    pnpm('pack-platform-binding', ['pack', '--out', platformTarball], binding)
    tarballs[target.packageName] = `file:${slash(platformTarball)}`
    save()

    function installDashboard(app) {
      copyDashboard(app)
      prepareScaffoldedApp(app, tarballs, workspaceYaml(tarballs))
      pnpm('install-dashboard', ['install', '--ignore-scripts'], app)
    }
    const dashboardAt = process.argv.indexOf('--dashboard-app')
    if (dashboardAt !== -1) {
      assert.ok(!skipped, 'dashboard preparation needs the full native binding')
      const dashboard = path.resolve(process.argv[dashboardAt + 1])
      assert.ok(!existsSync(dashboard), 'use a fresh dashboard directory')
      installDashboard(dashboard)
      pnpm('typecheck-dashboard', ['exec', 'tsc', '--noEmit'], dashboard)
      evidence.scope = 'Dashboard installed and typechecked from tarballs. APK build is separate.'
      evidence.passed = true
      return
    }

    const react = installedVersion('packages/core', 'react')
    const common = {
      react,
      '@types/react': installedVersion('packages/core', '@types/react'),
      typescript: installedVersion('.', 'typescript'),
    }
    const webPeers = {
      ...common,
      'react-dom': installedVersion('packages/core', 'react-dom'),
      '@types/react-dom': installedVersion('packages/core', '@types/react-dom'),
      three: installedVersion('packages/three', 'three'),
      vite: installedVersion('packages/vite', 'vite'),
      tailwindcss: installedVersion('packages/tailwind', 'tailwindcss'),
    }
    const nativePeers = {
      ...common,
      // React Native 0.89 needs a newer React than the packages install.
      react: installedVersion('examples/native-demo', 'react'),
      '@babel/runtime': installedVersion('examples/native-demo', '@babel/runtime'),
      'react-native': installedVersion('examples/native-demo', 'react-native'),
      '@react-native/metro-config': installedVersion(
        'examples/native-demo',
        '@react-native/metro-config',
      ),
      '@react-native/metro-babel-transformer': installedVersion(
        'examples/native-demo',
        '@react-native/metro-babel-transformer',
      ),
      '@react-native-community/cli': installedVersion(
        'examples/native-demo',
        '@react-native-community/cli',
      ),
      metro: installedVersion('examples/native-demo', 'metro'),
    }
    evidence.peers = { web: webPeers, native: nativePeers }
    for (const [kind, peers, hozo] of skipped
      ? []
      : [
          ['web', webPeers, WEB_CONSUMER_PACKAGES],
          [
            'native',
            {
              ...nativePeers,
              'react-native-svg': installedVersion('examples/native-demo', 'react-native-svg'),
              'react-native-safe-area-context': installedVersion(
                'examples/native-demo',
                'react-native-safe-area-context',
              ),
            },
            ['core', 'compiler', 'metro', 'ui', 'native', 'behaviors', 'charts', 'a2ui', 'svg'],
          ],
        ]) {
      const app = path.join(work, kind)
      cpSync(path.join(fixtureRoot, kind), app, { recursive: true })
      writeFileSync(
        path.join(app, 'package.json'),
        `${JSON.stringify({ name: `packed-hozo-${kind}`, private: true, type: 'module', devDependencies: { '@hozo/cli': tarballs['@hozo/cli'] }, dependencies: { ...peers, ...Object.fromEntries([...hozo, 'form'].map((name) => [`@hozo/${name}`, tarballs[`@hozo/${name}`]])) } }, null, 2)}\n`,
      )
      writeFileSync(path.join(app, 'pnpm-workspace.yaml'), workspaceYaml(tarballs))
      pnpm(`install-${kind}`, ['install', '--ignore-scripts'], app)
      const require = createRequire(path.join(app, 'package.json'))
      const compilerRequire = createRequire(require.resolve('@hozo/compiler/package.json'))
      const resolved = realpathSync(compilerRequire.resolve(target.packageName))
      assert.ok(resolved.startsWith(`${app}${path.sep}node_modules${path.sep}`))
      assert.equal(
        createHash('sha256').update(readFileSync(resolved)).digest('hex'),
        evidence.binding.sha256,
      )
      for (const slug of ['sign-in', 'settings', 'search-list']) {
        const screenArgs = ['exec', 'hozo', 'add', `screen/${slug}`]
        const screen = path.join(app, kind === 'web' ? 'src' : '', 'screens', slug)
        pnpm(`preview-${slug}-${kind}`, [...screenArgs, '--format', 'json'], app)
        assert.ok(!existsSync(screen))
        pnpm(`copy-${slug}-${kind}`, [...screenArgs, '--write'], app)
        const fixture = path.join(root, 'examples/storybook-demo/src/screens', slug)
        // A local Storybook build leaves generated styles next to the source.
        const source = readdirSync(fixture).filter((file) => !file.endsWith('.hozo.css'))
        assert.deepEqual(readdirSync(screen).sort(), source.sort())
        for (const file of readdirSync(screen))
          assert.deepEqual(
            readFileSync(path.join(screen, file)),
            readFileSync(path.join(fixture, file)),
          )
      }
      pnpm(`typecheck-${kind}`, ['exec', 'tsc', '--noEmit'], app)
      if (kind === 'web') {
        command('execute-compiler-ssr-three', process.execPath, ['probe.mjs'], app)
        command('execute-web-opt-in-media-webview', process.execPath, ['opt-in-probe.mjs'], app)
        pnpm('build-vite', ['exec', 'vite', 'build'], app)
        await browserCheck(app, output, evidence)
        save()
      } else {
        try {
          command('metro-autolink-codegen', process.execPath, ['probe.mjs'], app)
          // Reuse the installed RN project after verifying its original app.
          // Each new config/Metro process sees exactly the files for that step.
          for (const [index, step] of readNativeTutorial().entries()) {
            for (const file of step.files) {
              const dest = path.join(app, file.path)
              mkdirSync(path.dirname(dest), { recursive: true })
              writeFileSync(dest, file.content)
            }
            const stepNumber = String(index + 1)
            pnpm(`typecheck-native-tutorial-step-${stepNumber}`, ['exec', 'tsc', '--noEmit'], app)
            command(
              `bundle-native-tutorial-step-${stepNumber}`,
              process.execPath,
              ['probe-dashboard.mjs', stepNumber],
              app,
            )
          }
        } finally {
          if (existsSync(path.join(app, 'output')))
            cpSync(path.join(app, 'output'), path.join(output, 'native'), { recursive: true })
        }
      }
    }
    if (!skipped) {
      const app = path.join(work, 'next')
      cpSync(path.join(fixtureRoot, 'next'), app, { recursive: true })
      const dependencies = {
        ...common,
        'react-dom': webPeers['react-dom'],
        '@types/react-dom': webPeers['@types/react-dom'],
        '@types/node': installedVersion('examples/next-demo', '@types/node'),
        // Exercise Next's default TypeScript API, without the TS 7 CLI opt-in.
        typescript: '5.9.3',
        next: installedVersion('examples/next-demo', 'next'),
        ...Object.fromEntries(
          ['@hozo/a2ui', '@hozo/compiler', '@hozo/core', '@hozo/next', '@hozo/svg', '@hozo/ui'].map(
            (name) => [name, tarballs[name]],
          ),
        ),
      }
      writeFileSync(
        path.join(app, 'package.json'),
        `${JSON.stringify({ name: 'packed-hozo-next', private: true, type: 'module', dependencies }, null, 2)}\n`,
      )
      writeFileSync(path.join(app, 'pnpm-workspace.yaml'), workspaceYaml(tarballs))
      pnpm('install-next', ['install', '--ignore-scripts'], app)
      for (const [mode, bundler] of [
        ['turbopack', 'turbopack'],
        ['turbopack-warm', 'turbopack'],
        ['webpack', 'webpack'],
      ]) {
        pnpm(`build-next-${mode}`, ['exec', 'next', 'build', `--${bundler}`], app)
        command(`output-next-${mode}`, process.execPath, ['check.mjs'], app)
      }
    }
    // The getting-started guides, built from their own code blocks over a
    // stand-in for the framework's starter (`guide-snippets.mjs`).
    for (const name of onlyExpo ? [] : wasi ? ['vite'] : BUILT_GUIDES) {
      const guide = readGuide(name)
      const starter = GUIDE_STARTERS[name]
      const app = path.join(work, `guide-${name}`)
      cpSync(path.join(fixtureRoot, 'guides', name), app, { recursive: true })
      for (const file of guide.files) {
        mkdirSync(path.dirname(path.join(app, file.path)), { recursive: true })
        writeFileSync(path.join(app, file.path), file.content)
      }
      const specs = (names) =>
        Object.fromEntries(names.map((dep) => [dep, tarballs[dep] ?? guideVersion(dep)]))
      writeFileSync(
        path.join(app, 'package.json'),
        `${JSON.stringify({ name: `packed-hozo-guide-${name}`, private: true, type: 'module', dependencies: specs([...starter.packages, ...guide.dependencies]), devDependencies: specs(guide.devDependencies) }, null, 2)}\n`,
      )
      writeFileSync(path.join(app, 'pnpm-workspace.yaml'), workspaceYaml(tarballs, { wasi }))
      pnpm(`install-guide-${name}`, ['install', '--ignore-scripts'], app)
      pnpm(`build-guide-${name}`, ['exec', starter.build, 'build'], app)
      if (wasi) {
        // A guide that builds proves nothing about WASI unless WASI is what
        // compiled it. Ask the compiler which binding it loaded, the same
        // way the build did.
        const identity = JSON.parse(
          command(
            'binding-identity-wasi',
            process.execPath,
            [
              '--input-type=module',
              '-e',
              "import('@hozo/compiler').then((m) => console.log(JSON.stringify(m.getCompilerBindingIdentity())))",
            ],
            app,
          )
            .trim()
            .split('\n')
            .at(-1),
        )
        evidence.bindingIdentity = identity
        save()
        assert.equal(identity.specifier, WASI_TARGET.packageName)
        assert.ok(
          realpathSync(identity.path).startsWith(realpathSync(path.join(app, 'node_modules'))),
          `the WASI binding came from ${identity.path}, not the consumer's install`,
        )
      }
      const built = filesUnder(path.join(app, 'dist'))
        .filter((file) => /\.(?:js|css|html)$/.test(file))
        .map((file) => ({ file, content: readFileSync(file, 'utf8') }))
      const problems = guideOutputProblems(built)
      evidence.checks.push({
        name: `output-guide-${name}`,
        passed: problems.length === 0,
        problems,
      })
      save()
      assert.deepEqual(problems, [], `the ${name} guide's build is wrong`)
    }
    // The tutorial, built after every step (`parseSteps`): a reader stops
    // at each one to look, so each has to build, not only the last.
    if (!skipped) {
      const steps = readTutorial()
      const starter = json(path.join(TUTORIAL_STARTER, 'package.json'))
      const app = path.join(work, 'tutorial')
      cpSync(TUTORIAL_STARTER, app, {
        recursive: true,
        filter: (from) => !/[\\/](?:node_modules|dist)$/.test(from),
      })
      const installed = (pick) => [
        ...new Set(steps.flatMap((step) => pick(step)).filter((dep) => dep.startsWith('@hozo/'))),
      ]
      // Everything any step installs, up front: one install, then a build
      // per step. Only the starter's runtime packages come from its manifest;
      // its types and TypeScript play no part in `vite build`.
      const specs = (names) =>
        Object.fromEntries(names.map((dep) => [dep, tarballs[dep] ?? guideVersion(dep)]))
      writeFileSync(
        path.join(app, 'package.json'),
        `${JSON.stringify(
          {
            name: 'packed-hozo-tutorial',
            private: true,
            type: 'module',
            dependencies: specs([
              ...GUIDE_STARTERS.vite.packages,
              ...Object.keys(starter.dependencies).filter((dep) => dep.startsWith('@hozo/')),
              ...installed((step) => step.dependencies),
            ]),
            devDependencies: specs([
              ...Object.keys(starter.devDependencies).filter((dep) => dep.startsWith('@hozo/')),
              ...installed((step) => step.devDependencies),
            ]),
          },
          null,
          2,
        )}\n`,
      )
      writeFileSync(path.join(app, 'pnpm-workspace.yaml'), workspaceYaml(tarballs))
      pnpm('install-tutorial', ['install', '--ignore-scripts'], app)
      for (const [index, step] of steps.entries()) {
        for (const file of step.files) {
          mkdirSync(path.dirname(path.join(app, file.path)), { recursive: true })
          writeFileSync(path.join(app, file.path), file.content)
        }
        // A step with no files leaves the project as the last build saw it.
        if (index > 0 && step.files.length === 0) continue
        const name = `build-tutorial-step-${index + 1}`
        pnpm(name, ['exec', 'vite', 'build'], app)
        // The tutorial's code is all the reader wrote, and it is clean: a
        // Hozo warning here is one about a package's own files, which the
        // reader can neither find nor fix (#2491). The one line saying how
        // many were left out is not one of them (#2508).
        const warnings = readFileSync(path.join(output, `${name}.log`), 'utf8')
          .split('\n')
          .filter(
            (line) => line.includes('[hozo]') && !line.includes('in installed packages not shown'),
          )
        assert.deepEqual(warnings, [], `${step.title}: the build prints Hozo warnings`)
      }
      const built = filesUnder(path.join(app, 'dist'))
        .filter((file) => /\.(?:js|css|html)$/.test(file))
        .map((file) => ({ file, content: readFileSync(file, 'utf8') }))
      const problems = tutorialOutputProblems(built)
      evidence.checks.push({ name: 'output-tutorial', passed: problems.length === 0, problems })
      save()
      assert.deepEqual(problems, [], "the tutorial's last step builds the wrong page")
    }
    // `hozo init` over the Vite starter as it ships (RFC 013 step 5): the
    // starter's own config and stylesheet, the guide's App, and the packed
    // CLI doing what the guide says to do by hand.
    if (!skipped) {
      const app = path.join(work, 'init-vite')
      cpSync(path.join(root, 'scripts/fixtures/starters/vite'), app, { recursive: true })
      cpSync(path.join(fixtureRoot, 'guides/vite'), app, { recursive: true })
      const guideApp = readGuide('vite').files.find((file) => file.path === 'src/App.tsx')
      writeFileSync(path.join(app, 'src/App.tsx'), guideApp.content)
      const starter = GUIDE_STARTERS.vite
      writeFileSync(
        path.join(app, 'package.json'),
        `${JSON.stringify({ name: 'packed-hozo-init-vite', private: true, type: 'module', dependencies: Object.fromEntries(starter.packages.map((dep) => [dep, guideVersion(dep)])), devDependencies: { '@hozo/cli': tarballs['@hozo/cli'] } }, null, 2)}\n`,
      )
      writeFileSync(path.join(app, 'pnpm-workspace.yaml'), workspaceYaml(tarballs))
      writeFileSync(path.join(app, '.gitignore'), 'node_modules\ndist\n')
      pnpm('install-init-vite', ['install', '--ignore-scripts'], app)
      // pnpm add <name>@<version> looks the version up on the registry
      // before applying workspace overrides. Check the install plan, then
      // install the candidate tarballs explicitly so an unpublished release
      // can exercise the same CLI writes, setup checks and production build.
      const plan = JSON.parse(
        pnpm('plan-init-vite', ['exec', 'hozo', 'init', '--format', 'json'], app),
      )
      const initVersion = compilerManifest.version
      assert.equal(plan.version, initVersion)
      assert.equal(plan.written, false)
      assert.deepEqual(plan.install, {
        commands: [
          `pnpm add @hozo/core@${initVersion}`,
          `pnpm add -D @hozo/vite@${initVersion} @hozo/compiler@${initVersion}`,
        ],
        ran: false,
      })
      pnpm('install-init-vite-core', ['add', tarballs['@hozo/core'], '--ignore-scripts'], app)
      pnpm(
        'install-init-vite-dev',
        ['add', '-D', tarballs['@hozo/vite'], tarballs['@hozo/compiler'], '--ignore-scripts'],
        app,
      )
      const git = (...args) =>
        command(
          'git-init-vite',
          'git',
          ['-c', 'user.email=packed@example.invalid', '-c', 'user.name=packed', ...args],
          app,
        )
      git('init', '-q')
      git('add', '-A')
      git('commit', '-q', '-m', 'starter')
      // Exits 1 if square finds a setup error after the edits.
      const applied = JSON.parse(
        pnpm('hozo-init-vite', ['exec', 'hozo', 'init', '--write', '--format', 'json'], app),
      )
      assert.equal(applied.written, true)
      assert.deepEqual(applied.install.commands, [])
      assert.ok(Array.isArray(applied.setup), 'init must run square on the installed tarballs')
      const config = readFileSync(path.join(app, 'vite.config.ts'), 'utf8')
      const theme = path.join(app, 'src/theme.css')
      assert.match(config, /plugins: \[hozo\(\{ css: 'src\/theme\.css' \}\), react\(\)\]/)
      // The token the guide's App uses, as a project would add it next; the
      // build then proves `css` points at the stylesheet init created.
      writeFileSync(
        theme,
        readFileSync(theme, 'utf8').replace(
          '@theme {\n}',
          '@theme {\n  --color-brand: oklch(62% 0.19 258);\n}',
        ),
      )
      pnpm('build-init-vite', ['exec', 'vite', 'build'], app)
      const built = filesUnder(path.join(app, 'dist'))
        .filter((file) => /\.(?:js|css|html)$/.test(file))
        .map((file) => ({ file, content: readFileSync(file, 'utf8') }))
      const problems = guideOutputProblems(built)
      evidence.checks.push({ name: 'output-init-vite', passed: problems.length === 0, problems })
      save()
      assert.deepEqual(problems, [], "hozo init's Vite build is wrong")
    }
    // `create-hozo` from its packed tarball (RFC 024): install the CLI in an
    // isolated runner, scaffold a Vite Web app and verify its production build,
    // then reuse the same installed CLI to scaffold the Expo app below.
    const createRunner = path.join(work, 'create-hozo-runner')
    if (!skipped) {
      mkdirSync(createRunner, { recursive: true })
      writeFileSync(
        path.join(createRunner, 'package.json'),
        `${JSON.stringify({ name: 'packed-create-hozo-runner', private: true, devDependencies: { 'create-hozo': tarballs['create-hozo'] } }, null, 2)}\n`,
      )
      writeFileSync(path.join(createRunner, 'pnpm-workspace.yaml'), workspaceYaml(tarballs))
      pnpm('install-create-hozo', ['install', '--ignore-scripts'], createRunner)
      const createVersion = pnpm(
        'version-create-hozo',
        ['exec', 'create-hozo', '--version'],
        createRunner,
      ).trim()
      assert.equal(createVersion, compilerManifest.version)

      const app = path.join(work, 'created-vite')
      const created = JSON.parse(
        pnpm(
          'create-hozo-vite',
          ['exec', 'create-hozo', app, '--template', 'vite', '--no-install', '--format', 'json'],
          createRunner,
        ),
      )
      assert.equal(created.schemaVersion, 1)
      assert.equal(created.template, 'vite')
      assert.equal(created.packageName, 'created-vite')
      assert.equal(created.installed, false)
      assert.ok(existsSync(path.join(app, '.gitignore')), 'create-hozo must restore .gitignore')
      const createdManifest = json(path.join(app, 'package.json'))
      assert.equal(createdManifest.name, 'created-vite')
      assert.equal(createdManifest.stackblitz, undefined)

      prepareScaffoldedApp(app, tarballs, workspaceYaml(tarballs))
      pnpm('install-created-vite', ['install', '--ignore-scripts'], app)
      pnpm('build-created-vite', ['exec', 'vite', 'build'], app)
      const built = filesUnder(path.join(app, 'dist'))
        .filter((file) => /\.(?:js|css|html)$/.test(file))
        .map((file) => ({ file, content: readFileSync(file, 'utf8') }))
      const problems = guideOutputProblems(built)
      evidence.checks.push({ name: 'output-created-vite', passed: problems.length === 0, problems })
      save()
      assert.deepEqual(problems, [], "create-hozo's Vite build is wrong")
    }
    if (!skipped) {
      const dashboard = path.join(work, 'github-dashboard')
      installDashboard(dashboard)
      pnpm('check-dashboard', ['run', 'check:consumer'], dashboard)
      const browser = await launchChrome()
      try {
        await driveDashboard(browser, path.join(dashboard, 'dist'), output)
        evidence.checks.push({ name: 'browser-dashboard', passed: true })
      } catch (error) {
        evidence.checks.push({ name: 'browser-dashboard', passed: false, error: String(error) })
        throw error
      } finally {
        await browser.close()
      }
    }
    // The Expo template: scaffolded through the packed `create-hozo` CLI in a
    // full run, or copied directly for `--only-expo` / `--expo-app`. Its own
    // test, its types, and an export for each platform it promises; the Web
    // export is opened and used.
    if (!wasi) {
      // `--expo-app <directory>` puts the installed app there and stops, for
      // a job that builds and runs it on a device.
      const appAt = process.argv.indexOf('--expo-app')
      const app = appAt === -1 ? path.join(work, 'expo') : path.resolve(process.argv[appAt + 1])
      if (!skipped && appAt === -1) {
        const created = JSON.parse(
          pnpm(
            'create-hozo-expo',
            ['exec', 'create-hozo', app, '--template', 'expo', '--no-install', '--format', 'json'],
            createRunner,
          ),
        )
        assert.equal(created.schemaVersion, 1)
        assert.equal(created.template, 'expo')
        assert.equal(created.packageName, 'expo')
        assert.ok(
          existsSync(path.join(app, '.gitignore')),
          'create-hozo expo must restore .gitignore',
        )
        const appJson = json(path.join(app, 'app.json'))
        assert.equal(appJson.expo.name, 'expo')
        assert.equal(appJson.expo.slug, 'expo')
        assert.equal(appJson.expo.scheme, 'expo')
        prepareScaffoldedApp(app, tarballs, workspaceYaml(tarballs))
      } else {
        prepareExpoTemplate(app, tarballs, workspaceYaml(tarballs))
      }
      pnpm('install-expo', ['install', '--ignore-scripts'], app)
      if (appAt !== -1) {
        addDeviceScreen(app)
        pnpm('typecheck-expo-device', ['exec', 'tsc', '--noEmit'], app)
        evidence.scope =
          'The Expo template installed from local release tarballs, with the screen a device check adds. Only its types were checked.'
        evidence.passed = true
        return
      }
      pnpm('typecheck-expo', ['exec', 'tsc', '--noEmit'], app)
      pnpm('jest-expo', ['exec', 'jest', '--maxWorkers=1'], app)
      for (const platform of ['web', 'android', 'ios']) {
        pnpm(
          `export-expo-${platform}`,
          ['exec', 'expo', 'export', '--platform', platform, '--output-dir', `dist/${platform}`],
          app,
        )
      }
      const browser = await launchChrome()
      try {
        await driveExpoWeb(browser, path.join(app, 'dist/web'), output)
        evidence.checks.push({ name: 'browser-expo-web', passed: true })
      } catch (error) {
        evidence.checks.push({ name: 'browser-expo-web', passed: false, error: String(error) })
        throw error
      } finally {
        await browser.close()
      }
      save()
    }
    evidence.passed = true
  } catch (error) {
    evidence.error = String(error.stack ?? error)
    throw error
  } finally {
    evidence.finishedAt = new Date().toISOString()
    save()
    // Retain the isolated installs for debugging, including failed ones.
    console.log(`[packed-consumer] passed=${evidence.passed}; apps retained at ${work}`)
  }
}

function launchChrome() {
  // The browser driver is a test tool, not a dependency available to the
  // consumer app. The app's own imports still resolve inside that app.
  const require = createRequire(path.join(root, 'examples/showcase/package.json'))
  const { chromium } = require('playwright-core')
  const executablePath = [
    // biome-ignore lint/suspicious/noUndeclaredEnvVars: this standalone evidence run is never Turbo-cached.
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((file) => file && existsSync(file))
  assert.ok(executablePath, 'Chrome is required; set CHROME_PATH')
  return chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] })
}

async function browserCheck(app, output, evidence) {
  const appRequire = createRequire(path.join(app, 'package.json'))
  const { preview } = await import(pathToFileURL(appRequire.resolve('vite')).href)
  const server = await preview({
    root: app,
    configFile: false,
    preview: { host: '127.0.0.1', port: 0 },
  })
  let browser
  let page
  const errors = []
  try {
    browser = await launchChrome()
    page = await browser.newPage()
    page.on('pageerror', (error) => errors.push(String(error)))
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`)
    await page.getByRole('heading', { name: 'Sign in' }).waitFor()
    await page.getByRole('switch', { name: 'Weekly summary' }).waitFor()
    await page.getByRole('searchbox', { name: 'Search items' }).waitFor()
    const button = page.getByRole('button', { name: 'Increment', exact: true })
    await button.waitFor()
    assert.equal(
      await button.evaluate((element) => getComputedStyle(element).backgroundColor),
      'rgb(8, 124, 80)',
    )
    await button.click()
    await page.getByText('Count: 1', { exact: true }).waitFor()
    await button.focus()
    await page.keyboard.press('Enter')
    await page.getByText('Count: 2', { exact: true }).waitFor()
    const a2uiButton = page.getByRole('button', { name: 'A2UI ping', exact: true })
    await a2uiButton.waitFor()
    assert.equal(
      await a2uiButton.evaluate((element) => getComputedStyle(element).backgroundColor),
      'rgb(8, 124, 80)',
    )
    await a2uiButton.click()
    await page.getByText('A2UI last action: ping', { exact: true }).waitFor()
    await page.screenshot({ path: path.join(output, 'web.png') })
    assert.deepEqual(errors, [])
    evidence.checks.push({ name: 'browser-ui-theme-pointer-keyboard', passed: true })
  } catch (error) {
    if (page) await page.screenshot({ path: path.join(output, 'web-failed.png') }).catch(() => {})
    evidence.checks.push({
      name: 'browser-ui-theme-pointer-keyboard',
      passed: false,
      error: String(error),
    })
    throw error
  } finally {
    writeFileSync(path.join(output, 'browser.log'), `${errors.join('\n')}\n`)
    await browser?.close()
    await new Promise((resolve) => server.httpServer.close(resolve))
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main()
