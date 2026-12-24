import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { run } from './index.mjs'
import { runWidget } from './widget.mjs'

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url))

const capture = () => {
  const stream = {
    output: '',
    write(value) {
      stream.output += value
    },
  }
  return stream
}
const io = () => ({ stdout: capture(), stderr: capture() })

function fixture(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-widget-cli-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [file, source] of Object.entries(files)) {
    const target = path.join(root, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, source, 'utf8')
  }
  return root
}

const SAMPLE_WIDGET = `import { View, Text, Link } from '@hozo/core'

interface StatusProps {
  title: string
  onTime: boolean
}

export function StatusWidget({ title, onTime }: StatusProps) {
  return (
    <View className="flex-col gap-2 p-4 rounded-xl bg-white dark:bg-slate-900">
      <Text className="text-base font-bold text-slate-900 dark:text-slate-50">{title}</Text>
      <Text className={onTime ? 'text-xs font-medium text-emerald-600' : 'text-xs font-medium text-red-600'}>
        {onTime ? 'On time' : 'Delayed'}
      </Text>
      <Link href="hozo://status" className="text-xs font-bold text-blue-600">
        Open
      </Link>
    </View>
  )
}
`

test('hozo widget emits SwiftUI and Jetpack Glance to stdout, writes files, and enforces --check', async (t) => {
  const root = fixture(t, {
    'package.json': JSON.stringify({ name: 'widget-app' }),
    'src/StatusWidget.tsx': SAMPLE_WIDGET,
  })

  // Print JSON for both targets without writing files.
  const printed = io()
  assert.equal(
    await runWidget(
      ['src/StatusWidget.tsx', '--package', 'dev.hozo.demo', '--scaffold', '--format', 'json'],
      printed,
      root,
    ).then((r) => r.exit),
    0,
  )
  const report = JSON.parse(printed.stdout.output)
  assert.equal(report.schemaVersion, 1)
  assert.equal(report.components, 1)
  assert.equal(report.scaffold, true)
  assert.equal(report.scaffoldKind, 'widget')
  assert.equal(report.diagnostics.length, 0)
  assert.equal(report.files.length, 2)
  const swiftFile = report.files.find((f) => f.target === 'swiftui')
  const glanceFile = report.files.find((f) => f.target === 'glance')
  assert.equal(swiftFile.filename, 'StatusWidget.swift')
  assert.match(swiftFile.code, /#if canImport\(WidgetKit\)/)
  assert.match(swiftFile.code, /public struct StatusWidgetHost: Widget/)
  assert.equal(glanceFile.filename, 'StatusWidget.kt')
  assert.match(glanceFile.code, /package dev\.hozo\.demo/)
  assert.match(glanceFile.code, /class StatusAppWidget : GlanceAppWidget\(\)/)
  assert.match(glanceFile.code, /class StatusWidgetReceiver : GlanceAppWidgetReceiver\(\)/)

  // --check fails with exit 1 before files are written.
  const missing = io()
  const missingRes = await runWidget(
    ['src/StatusWidget.tsx', '--out', 'gen', '--check', '--package', 'dev.hozo.demo', '--scaffold'],
    missing,
    root,
  )
  assert.equal(missingRes.exit, 1)
  assert.match(missing.stderr.output, /2 generated widget files missing or out of date/)
  assert.equal(existsSync(path.join(root, 'gen', 'StatusWidget.swift')), false)

  // --out writes both files.
  const written = io()
  const writeRes = await runWidget(
    ['src/StatusWidget.tsx', '--out', 'gen', '--package', 'dev.hozo.demo', '--scaffold'],
    written,
    root,
  )
  assert.equal(writeRes.exit, 0)
  assert.match(written.stdout.output, /\[written\] gen\/StatusWidget\.swift/)
  assert.match(written.stdout.output, /\[written\] gen\/StatusWidget\.kt/)
  assert.ok(existsSync(path.join(root, 'gen', 'StatusWidget.swift')))
  assert.ok(existsSync(path.join(root, 'gen', 'StatusWidget.kt')))

  // --check passes once files are current.
  const current = io()
  const currentRes = await runWidget(
    ['src/StatusWidget.tsx', '--out', 'gen', '--check', '--package', 'dev.hozo.demo', '--scaffold'],
    current,
    root,
  )
  assert.equal(currentRes.exit, 0)
  assert.match(current.stdout.output, /\[current\] gen\/StatusWidget\.swift/)
  assert.match(current.stdout.output, /\[current\] gen\/StatusWidget\.kt/)

  // Drifting one generated file fails --check without modifying disk.
  const ktPath = path.join(root, 'gen', 'StatusWidget.kt')
  writeFileSync(ktPath, '// edited by hand\n', 'utf8')
  const stale = io()
  const staleRes = await runWidget(
    ['src/StatusWidget.tsx', '--out', 'gen', '--check', '--package', 'dev.hozo.demo', '--scaffold'],
    stale,
    root,
  )
  assert.equal(staleRes.exit, 1)
  assert.match(stale.stdout.output, /\[stale\] gen\/StatusWidget\.kt/)
  assert.equal(readFileSync(ktPath, 'utf8'), '// edited by hand\n')
})

test('hozo widget reads project @theme CSS and lowers paired dark semantic tokens', async (t) => {
  const root = fixture(t, {
    'package.json': JSON.stringify({ name: 'themed-widget-app' }),
    'src/theme.css': `@theme {
  --color-hozo-surface: #ffffff;
  --color-hozo-surface--dark: #0f172a;
  --color-hozo-text: #0f172a;
  --color-hozo-text--dark: #f8fafc;
}
`,
    'src/ThemedWidget.tsx': `import { View, Text } from '@hozo/core'
export function ThemedWidget({ heading }: { heading: string }) {
  return (
    <View className="p-4 rounded-xl bg-hozo-surface">
      <Text className="text-sm font-bold text-hozo-text">{heading}</Text>
    </View>
  )
}
`,
  })

  const streams = io()
  const res = await runWidget(
    ['src/ThemedWidget.tsx', '--css', 'src/theme.css', '--format', 'json'],
    streams,
    root,
  )
  assert.equal(res.exit, 0, streams.stderr.output)
  const report = JSON.parse(streams.stdout.output)
  assert.equal(report.theme.status, 'resolved')
  assert.equal(report.theme.css, 'src/theme.css')
  assert.equal(report.diagnostics.length, 0)

  const swift = report.files.find((f) => f.target === 'swiftui')
  assert.match(swift.code, /@Environment\(\\\.colorScheme\) private var colorScheme/)
  assert.match(swift.code, /colorScheme == \.dark/)

  const glance = report.files.find((f) => f.target === 'glance')
  assert.match(
    glance.code,
    /DayNightColorProvider\(day = Color\(0xFFFFFFFF\), night = Color\(0xFF0F172A\)\)/,
  )
  assert.match(
    glance.code,
    /DayNightColorProvider\(day = Color\(0xFF0F172A\), night = Color\(0xFFF8FAFC\)\)/,
  )
})

test('hozo widget refuses non-declarative hooks/handlers with exit 1 and reports exit 2 usage errors', async (t) => {
  const root = fixture(t, {
    'package.json': JSON.stringify({ name: 'bad-widget-app' }),
    'src/BadWidget.tsx': `import { useState } from 'react'
import { View, Text, Pressable } from '@hozo/core'
export function BadWidget({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <View className="p-4">
      <Pressable onPress={() => setCount(count + 1)}>
        <Text>{label}</Text>
      </Pressable>
    </View>
  )
}
`,
  })

  const refused = io()
  const refusedRes = await runWidget(
    ['src/BadWidget.tsx', '--target', 'swiftui', '--out', 'gen'],
    refused,
    root,
  )
  assert.equal(refusedRes.exit, 1)
  assert.match(refused.stderr.output, /diagnostic/)
  assert.equal(existsSync(path.join(root, 'gen', 'BadWidget.swift')), false)

  for (const [argv, code] of [
    [['widget'], 'missing-file'],
    [['widget', path.join(root, 'missing.tsx')], 'file-not-found'],
    [['widget', path.join(root, 'src/BadWidget.tsx'), '--target', 'web'], 'invalid-option'],
    [['widget', path.join(root, 'src/BadWidget.tsx'), '--check'], 'invalid-option'],
    [['widget', path.join(root, 'src/BadWidget.tsx'), '--package', 'bad-pkg'], 'invalid-option'],
    [
      ['widget', path.join(root, 'src/BadWidget.tsx'), '--scaffold-kind', 'unknown'],
      'invalid-option',
    ],
    [
      ['widget', path.join(root, 'src/BadWidget.tsx'), '--families', 'small,medium'],
      'invalid-option',
    ],
    [
      ['widget', path.join(root, 'src/BadWidget.tsx'), '--scaffold', '--families', 'tiny'],
      'invalid-option',
    ],
    [['widget', path.join(root, 'src/BadWidget.tsx'), '--unknown'], 'unknown-option'],
  ]) {
    const streams = io()
    assert.equal(await run([...argv, '--format', 'json'], streams), 2, argv.join(' '))
    assert.equal(JSON.parse(streams.stdout.output).error.code, code, argv.join(' '))
  }
})

test('hozo widget supports --families, --scaffold-kind app-intent, and --scaffold-kind live-activity', async (t) => {
  const root = fixture(t, {
    'package.json': JSON.stringify({ name: 'widget-families-app' }),
    'src/StatusWidget.tsx': SAMPLE_WIDGET,
  })

  // Multi-family StaticConfiguration + Glance SizeMode.Responsive
  const multi = io()
  assert.equal(
    (
      await runWidget(
        [
          'src/StatusWidget.tsx',
          '--scaffold',
          '--families',
          'small,medium,large',
          '--format',
          'json',
        ],
        multi,
        root,
      )
    ).exit,
    0,
    multi.stderr.output,
  )
  const multiReport = JSON.parse(multi.stdout.output)
  assert.deepEqual(multiReport.families, ['small', 'medium', 'large'])
  const multiSwift = multiReport.files.find((f) => f.target === 'swiftui')
  const multiGlance = multiReport.files.find((f) => f.target === 'glance')
  assert.match(
    multiSwift.code,
    /\.supportedFamilies\(\[\.systemSmall, \.systemMedium, \.systemLarge\]\)/,
  )
  assert.match(multiGlance.code, /override val sizeMode: SizeMode = SizeMode\.Responsive\(/)
  assert.match(multiGlance.code, /DpSize\(110\.dp, 110\.dp\)/)

  // SwiftUI AppIntentConfiguration with accessory family guard
  const intent = io()
  assert.equal(
    (
      await runWidget(
        [
          'src/StatusWidget.tsx',
          '--target',
          'swiftui',
          '--scaffold-kind',
          'app-intent',
          '--families',
          'small,accessoryRectangular',
          '--format',
          'json',
        ],
        intent,
        root,
      )
    ).exit,
    0,
    intent.stderr.output,
  )
  const intentReport = JSON.parse(intent.stdout.output)
  assert.equal(intentReport.scaffold, true)
  assert.equal(intentReport.scaffoldKind, 'app-intent')
  assert.match(intentReport.files[0].code, /AppIntentConfiguration\(/)
  assert.match(intentReport.files[0].code, /StatusConfigurationIntent: WidgetConfigurationIntent/)
  assert.match(intentReport.files[0].code, /#if os\(iOS\) \|\| os\(watchOS\)/)

  // SwiftUI Live Activity (ActivityKit + DynamicIsland)
  const live = io()
  assert.equal(
    (
      await runWidget(
        [
          'src/StatusWidget.tsx',
          '--target',
          'swiftui',
          '--scaffold-kind',
          'live-activity',
          '--format',
          'json',
        ],
        live,
        root,
      )
    ).exit,
    0,
    live.stderr.output,
  )
  const liveReport = JSON.parse(live.stdout.output)
  assert.equal(liveReport.scaffoldKind, 'live-activity')
  assert.match(
    liveReport.files[0].code,
    /ActivityConfiguration\(for: StatusActivityAttributes\.self\)/,
  )
  assert.match(liveReport.files[0].code, /DynamicIslandExpandedRegion\(\.bottom\)/)

  // Glance refuses iOS-only live-activity scaffold explicitly with exit 1
  const badGlance = io()
  assert.equal(
    (
      await runWidget(
        [
          'src/StatusWidget.tsx',
          '--target',
          'glance',
          '--scaffold-kind',
          'live-activity',
          '--format',
          'json',
        ],
        badGlance,
        root,
      )
    ).exit,
    1,
  )
  const badGlanceReport = JSON.parse(badGlance.stdout.output)
  assert.ok(
    badGlanceReport.diagnostics.some(
      (d) => d.severity === 'error' && d.message.includes('live-activity'),
    ),
  )
})

test('hozo widget --help loads no compiler addon', () => {
  const hook = `data:text/javascript,${encodeURIComponent(
    "import { registerHooks } from 'node:module'; registerHooks({ resolve(s, c, next) { if (/@hozo\\.(compiler|tailwind)/.test(s)) process.stderr.write('loaded ' + s + '\\n'); return next(s, c) } })",
  )}`
  const result = spawnSync(process.execPath, ['--import', hook, cli, 'widget', '--help'], {
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  assert.match(result.stdout, /^Usage: hozo widget <file> \[options\]/)
})
