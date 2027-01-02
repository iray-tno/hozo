import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  GUIDE_STARTERS,
  guideOutputProblems,
  tutorialOutputProblems,
} from './check-packed-consumer.mjs'
import {
  BUILT_GUIDES,
  parseGuide,
  parseSteps,
  readGuide,
  readNativeTutorial,
  readTutorial,
  TUTORIAL_STARTER,
} from './guide-snippets.mjs'

test('a titled block is a file, an npm install block is a dependency, the rest is prose', () => {
  const guide = parseGuide(
    [
      '```sh',
      'npm install --save-dev @hozo/vite @hozo/compiler',
      'npm install @hozo/core react',
      '```',
      '',
      '```ts title="vite.config.ts"',
      'export default {}',
      '```',
      '',
      '```ts',
      'plugins: [hozo()] // a fragment, not a file',
      '```',
      '',
      '```sh',
      'npm run dev',
      '```',
    ].join('\n'),
  )
  assert.deepEqual(guide.files, [{ path: 'vite.config.ts', content: 'export default {}\n' }])
  assert.deepEqual(guide.devDependencies, ['@hozo/vite', '@hozo/compiler'])
  assert.deepEqual(guide.dependencies, ['@hozo/core', 'react'])
})

test('a file named twice is an error, not a silent overwrite', () => {
  const block = '```ts title="a.ts"\nx\n```\n'
  assert.throws(() => parseGuide(block + block), /a\.ts appears twice/)
})

// Offline, on every change: a guide edit that drops a title or the install
// line would otherwise go unnoticed until the weekly packed-consumer run.
const expected = {
  vite: ['vite.config.ts', 'src/theme.css', 'src/App.tsx'],
  astro: [
    'astro.config.mjs',
    'src/theme.css',
    'tsconfig.json',
    'src/components/Hello.tsx',
    'src/pages/index.astro',
  ],
}
for (const name of BUILT_GUIDES) {
  test(`the ${name} guide still describes a whole project`, () => {
    const guide = readGuide(name)
    assert.deepEqual(
      guide.files.map((file) => file.path),
      expected[name],
    )
    assert.ok(guide.dependencies.includes('@hozo/core'))
    assert.ok(guide.devDependencies.includes('@hozo/vite'))
    assert.ok(guide.devDependencies.includes('@hozo/compiler'))
    assert.ok(GUIDE_STARTERS[name], `${name} has no starter in check-packed-consumer.mjs`)
  })
}

test('guide output problems name what is missing', () => {
  const good = [
    { file: 'index.html', content: '<h1 class="hozo-x">Hi</h1>' },
    { file: 'a.css', content: '.hozo-x{color:oklch(62% .19 258)}' },
    { file: 'a.js', content: 'import{jsx}from"react/jsx-runtime"' },
  ]
  assert.deepEqual(guideOutputProblems(good), [])
  // Vite's bundle quotes the tag with backticks.
  assert.deepEqual(
    guideOutputProblems([...good.slice(1), { file: 'b.js', content: 'f.jsx(`h1`,{})' }]),
    [],
  )
  assert.deepEqual(
    guideOutputProblems([
      ...good.slice(0, 2),
      { file: 'a.js', content: 'import{View}from"@hozo/core"' },
    ]),
    ['a client chunk still imports @hozo/core'],
  )
  assert.equal(guideOutputProblems(good.slice(1)).length, 1)
  assert.equal(guideOutputProblems([good[0], good[2]]).length, 1)
})

test('a tutorial is its steps, each with the files and installs it adds', () => {
  const steps = parseSteps(
    [
      'Intro, not a step.',
      '```ts title="ignored.ts"',
      'x',
      '```',
      '## 1. Start',
      '```sh',
      'npm install @hozo/ui',
      '```',
      '## 2. Change it',
      '```ts title="a.ts"',
      'one',
      '```',
      '## 3. Change it again',
      '```ts title="a.ts"',
      'two',
      '```',
    ].join('\n'),
  )
  assert.deepEqual(
    steps.map((step) => [step.title, step.files, step.dependencies]),
    [
      ['1. Start', [], ['@hozo/ui']],
      ['2. Change it', [{ path: 'a.ts', content: 'one\n' }], []],
      ['3. Change it again', [{ path: 'a.ts', content: 'two\n' }], []],
    ],
  )
})

// Offline, like the guides above: the packed consumer builds every step, but
// only weekly and on the PRs that touch it. These catch the slips that need
// no build to see, on every change.
test('every step of the tutorial imports only what the reader has by then', () => {
  const steps = readTutorial()
  assert.ok(steps.length >= 4, 'the tutorial lost its steps')
  const starter = JSON.parse(readFileSync(path.join(TUTORIAL_STARTER, 'package.json'), 'utf8'))
  const installed = new Set([
    ...Object.keys(starter.dependencies),
    ...Object.keys(starter.devDependencies),
  ])
  const files = new Map()
  for (const step of steps) {
    for (const dep of [...step.dependencies, ...step.devDependencies]) installed.add(dep)
    for (const file of step.files) files.set(file.path, file.content)
    for (const [at, content] of files) {
      for (const [, spec] of content.matchAll(/\bfrom '([^']+)'/g)) {
        if (spec.startsWith('.')) {
          const target = path.posix.join(path.posix.dirname(at), spec)
          assert.ok(
            files.has(target) || existsSync(path.join(TUTORIAL_STARTER, target)),
            `${step.title}: ${at} imports ${spec}, which no step has written yet`,
          )
        } else {
          const parts = spec.split('/')
          const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
          assert.ok(
            installed.has(name),
            `${step.title}: ${at} imports ${name} before a step installs it`,
          )
        }
      }
    }
  }
  // The starter's config is what makes the theme the tutorial edits count.
  assert.match(
    readFileSync(path.join(TUTORIAL_STARTER, 'vite.config.ts'), 'utf8'),
    /hozo\(\{ css: 'src\/theme\.css' \}\)/,
  )
})

test('tutorial output problems name what is missing', () => {
  const page = {
    file: 'a.js',
    content:
      'jsx("header");jsx("main");jsx("h1");jsx(`section`);jsx("table");jsx("th");"Revenue by month, online and in store"',
  }
  assert.deepEqual(tutorialOutputProblems([page]), [])
  assert.deepEqual(
    tutorialOutputProblems([{ ...page, content: page.content.replace('jsx("table");', '') }]),
    ['no <table>: a primitive the tutorial names did not lower'],
  )
})

test('the Native dashboard keeps each numbered step and reuses the Web source', () => {
  const steps = readNativeTutorial()
  assert.equal(steps.length, 3)
  const webFiles = readTutorial().flatMap((step) => step.files)
  assert.deepEqual(
    steps.map(({ files }) => files.map(({ path }) => path)),
    [
      [
        'src/data.ts',
        'metro.config.cjs',
        'theme.css',
        'App.tsx',
        'src/KeyFigures.tsx',
        'src/DashboardBody.tsx',
      ],
      ['src/RevenueChart.tsx', 'src/DashboardBody.tsx'],
      ['src/RecentOrders.tsx', 'src/DashboardBody.tsx'],
    ],
  )
  for (const [index, name] of ['src/data.ts', 'src/RevenueChart.tsx'].entries())
    assert.deepEqual(
      steps[index].files[0],
      webFiles.find(({ path }) => path === name),
    )

  assert.deepEqual(steps[0].devDependencies, ['@hozo/metro', '@hozo/compiler'])
  assert.deepEqual(steps[0].dependencies, [
    '@hozo/core',
    '@hozo/ui',
    'react-native-safe-area-context',
    'react-native-svg',
  ])
  assert.deepEqual(steps[1].dependencies, ['@hozo/charts'])
  assert.match(steps[0].files[1].content, /withHozo\([\s\S]*css: 'theme\.css'/)
})
