// The templates are projects ready to open in StackBlitz. Every one has to
// install there, and one named after a getting-started guide is that guide's
// project: these checks keep it from drifting away from the guide, which
// would leave the "Open in StackBlitz" link showing a project the guide no
// longer describes. Whether the guide's project builds is
// `check-packed-consumer.mjs`'s job, against packed packages, with and
// without WASI.

import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { GUIDE_STARTERS } from './check-packed-consumer.mjs'
import { readGuide } from './guide-snippets.mjs'
import {
  applyTemplateMetadata,
  stackblitzStartCommand,
  TEMPLATES_DIR,
  templateNames,
  withHozoVersions,
} from './template-metadata.mjs'

const guidePath = (name) =>
  new URL(`../apps/landing/src/content/docs/docs/getting-started/${name}.md`, import.meta.url)

/**
 * The packages a template's sources import, by package name. Every source
 * file outside what an install or a build writes, not only `src/`: Next.js
 * keeps its pages in `app/`, and a config file imports the integration.
 */
function importedPackages(dir) {
  const names = new Set()
  for (const file of readdirSync(dir, { recursive: true })) {
    if (!/\.(?:tsx?|mjs|astro)$/.test(file)) continue
    if (/^(?:node_modules|\.next|dist)[\\/]/.test(file)) continue
    const source = readFileSync(path.join(dir, file), 'utf8')
    for (const [, spec] of source.matchAll(/\bfrom '([^.'][^']*)'/g)) {
      const parts = spec.split('/')
      names.add(spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0])
    }
  }
  return names
}

function namesPublishedVersions(name, manifest) {
  test(`templates/${name} names published versions`, () => {
    const { current, text } = applyTemplateMetadata(name)
    assert.equal(current, text, 'run node scripts/template-metadata.mjs')
    for (const [dep, range] of Object.entries({
      ...manifest.dependencies,
      ...manifest.devDependencies,
    })) {
      assert.doesNotMatch(range, /^(?:workspace|file|link):/, `${dep} is not from npm`)
    }
  })
}

// StackBlitz runs a Web server and nothing else, so a template whose point is
// iOS and Android is copied instead, and is not linked there.
const COPIED_ONLY = new Set(['expo'])

for (const name of templateNames()) {
  const dir = path.join(TEMPLATES_DIR, name)
  const manifest = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))
  // To `main`, so it works once the directory is merged and breaks if it is
  // renamed; the tests below keep the links and the directory in step.
  const link = `https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/${name}`

  test(`templates/${name} declares every package its sources import`, () => {
    // An undeclared one can still build here, hoisted in by another, and then
    // fail in StackBlitz, which installs what the manifest names.
    const declared = { ...manifest.dependencies, ...manifest.devDependencies }
    for (const dep of importedPackages(dir)) {
      assert.ok(declared[dep], `${dep} is imported but not declared`)
    }
  })

  if (COPIED_ONLY.has(name)) {
    test(`templates/${name} is copied, and the README says how`, () => {
      assert.equal(manifest.stackblitz, undefined)
      const degit = `npx degit iray-tno/hozo/templates/${name} my-app`
      assert.ok(readFileSync(path.join(dir, 'README.md'), 'utf8').includes(degit))
      assert.ok(
        readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes(
          `(templates/${name}/)`,
        ),
        `README.md does not link templates/${name}`,
      )
    })
    namesPublishedVersions(name, manifest)
    continue
  }

  test(`templates/${name} installs the WASI compiler when StackBlitz starts it`, () => {
    assert.match(
      manifest.stackblitz?.startCommand ?? '',
      /@hozo\/compiler-wasm32-wasi@\d+\.\d+\.\d+ && npm run dev(?: -- .+)?$/,
    )
  })

  test(`templates/${name}/README.md opens it in StackBlitz`, () => {
    assert.ok(
      readFileSync(path.join(dir, 'README.md'), 'utf8').includes(link),
      `templates/${name}/README.md does not link ${link}`,
    )
  })

  test(`the repository README opens templates/${name} in StackBlitz`, () => {
    // Its "Try it" is where a visitor on GitHub looks; a template missing
    // from it is one nobody finds.
    assert.ok(
      readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes(link),
      `README.md does not link ${link}`,
    )
  })

  namesPublishedVersions(name, manifest)

  // A template named after a getting-started guide is that guide's project.
  if (!existsSync(guidePath(name))) continue

  test(`the ${name} guide opens templates/${name} in StackBlitz`, () => {
    assert.ok(
      readFileSync(guidePath(name), 'utf8').includes(link),
      `the ${name} guide does not link ${link}`,
    )
  })

  test(`templates/${name} carries the ${name} guide's files as written`, () => {
    const guide = readGuide(name)
    for (const file of guide.files) {
      const at = path.join(dir, file.path)
      assert.ok(existsSync(at), `${file.path} is in the guide but not the template`)
      assert.equal(readFileSync(at, 'utf8'), file.content, `${file.path} differs from the guide`)
    }
  })

  test(`templates/${name} installs what the guide and its starter install`, () => {
    const guide = readGuide(name)
    // A guide the packed consumer does not build has no starter listed.
    const starter = GUIDE_STARTERS[name] ?? { packages: [] }
    const declared = { ...manifest.dependencies, ...manifest.devDependencies }
    for (const dep of [...starter.packages, ...guide.dependencies, ...guide.devDependencies]) {
      assert.ok(declared[dep], `${dep} is installed by the guide but not declared by the template`)
    }
    for (const dep of guide.devDependencies) {
      assert.ok(manifest.devDependencies?.[dep], `${dep} is a dev dependency in the guide`)
    }
  })
}

test("templates/expo runs the testing guide's React Native code", () => {
  const guide = readFileSync(
    new URL('../apps/landing/src/content/docs/docs/guides/testing.md', import.meta.url),
    'utf8',
  ).replaceAll('\r\n', '\n')
  const blocks = [...guide.matchAll(/^```\w+ title="(.+)"\n([\s\S]*?)^```$/gm)]
  for (const file of ['src/ContactForm.tsx', 'src/ContactForm.test.tsx', 'jest.config.js']) {
    // The last of a name: the Web's test and the plain React Native config
    // come before Expo's.
    const shown = blocks.findLast(([, name]) => name === file)?.[2]
    const at = path.join(TEMPLATES_DIR, 'expo', file)
    assert.equal(readFileSync(at, 'utf8').replaceAll('\r\n', '\n'), shown, file)
  }
})

test("a release moves a start command's WASI version and keeps the rest of it", () => {
  const command = (version) =>
    `npm install --no-save --force @hozo/compiler-wasm32-wasi@${version} && npm run dev -- --webpack`
  assert.equal(
    withHozoVersions({ stackblitz: { startCommand: command('0.6.0') } }, '2.3.4').stackblitz
      .startCommand,
    command('2.3.4'),
  )
})

test('templates are outside the pnpm workspace, so they install from npm', () => {
  const workspace = readFileSync(new URL('../pnpm-workspace.yaml', import.meta.url), 'utf8')
  assert.doesNotMatch(workspace, /^\s*-\s*["']?templates\b/m)
})

test('every @hozo dependency moves to the release version and nothing else does', () => {
  assert.deepEqual(
    withHozoVersions(
      {
        stackblitz: { startCommand: '' },
        dependencies: { '@hozo/core': '^0.1.0', react: '^19.0.0' },
        devDependencies: { '@hozo/vite': '0.1.0' },
      },
      '2.3.4',
    ),
    {
      stackblitz: { startCommand: stackblitzStartCommand('2.3.4') },
      dependencies: { '@hozo/core': '^2.3.4', react: '^19.0.0' },
      devDependencies: { '@hozo/vite': '^2.3.4' },
    },
  )
})
