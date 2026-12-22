import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { compile, compileNative, compileWidget } from '@hozo/compiler'

const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const statusSource = readFileSync(path.join(exampleRoot, 'src', 'status-widget.tsx'), 'utf8')
const richSource = readFileSync(path.join(exampleRoot, 'src', 'rich-swiftui-widget.tsx'), 'utf8')
const negativeSource = readFileSync(path.join(exampleRoot, 'src', 'negative-controls.tsx'), 'utf8')

const ALLOWED_GLANCE_IMPORTS = new Set([
  'android.content.Intent',
  'android.net.Uri',
  'androidx.compose.runtime.Composable',
  'androidx.compose.ui.graphics.Color',
  'androidx.compose.ui.unit.dp',
  'androidx.compose.ui.unit.sp',
  'androidx.glance.GlanceModifier',
  'androidx.glance.Image',
  'androidx.glance.ImageProvider',
  'androidx.glance.Visibility',
  'androidx.glance.action.clickable',
  'androidx.glance.appwidget.LinearProgressIndicator',
  'androidx.glance.appwidget.action.actionStartActivity',
  'androidx.glance.appwidget.cornerRadius',
  'androidx.glance.background',
  'androidx.glance.color.ColorProvider as DayNightColorProvider',
  'androidx.glance.layout.Alignment',
  'androidx.glance.layout.Box',
  'androidx.glance.layout.Column',
  'androidx.glance.layout.ContentScale',
  'androidx.glance.layout.Row',
  'androidx.glance.layout.Spacer',
  'androidx.glance.layout.fillMaxHeight',
  'androidx.glance.layout.fillMaxSize',
  'androidx.glance.layout.fillMaxWidth',
  'androidx.glance.layout.height',
  'androidx.glance.layout.padding',
  'androidx.glance.layout.size',
  'androidx.glance.layout.width',
  'androidx.glance.semantics.contentDescription',
  'androidx.glance.semantics.semantics',
  'androidx.glance.text.FontStyle',
  'androidx.glance.text.FontWeight',
  'androidx.glance.text.Text',
  'androidx.glance.text.TextAlign',
  'androidx.glance.text.TextDecoration',
  'androidx.glance.text.TextStyle',
  'androidx.glance.unit.ColorProvider',
  'androidx.glance.visibility',
])

function assertBalancedDelimiters(code, label) {
  let braces = 0
  let parens = 0
  let brackets = 0
  let inString = false
  let escaped = false
  for (let i = 0; i < code.length; i++) {
    const ch = code[i]
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (ch === '\\') {
        escaped = true
      } else if (ch === '"') {
        inString = false
      }
      continue
    }
    if (ch === '"') {
      inString = true
    } else if (ch === '{') {
      braces++
    } else if (ch === '}') {
      braces--
    } else if (ch === '(') {
      parens++
    } else if (ch === ')') {
      parens--
    } else if (ch === '[') {
      brackets++
    } else if (ch === ']') {
      brackets--
    }
    assert.ok(braces >= 0, `${label}: unmatched '}'`)
    assert.ok(parens >= 0, `${label}: unmatched ')'`)
    assert.ok(brackets >= 0, `${label}: unmatched ']'`)
  }
  assert.equal(inString, false, `${label}: unterminated string literal`)
  assert.equal(braces, 0, `${label}: unbalanced braces (${braces})`)
  assert.equal(parens, 0, `${label}: unbalanced parens (${parens})`)
  assert.equal(brackets, 0, `${label}: unbalanced brackets (${brackets})`)
}

function hasSwiftc() {
  if (process.platform !== 'darwin') return false
  try {
    execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

test('one Hozo TSX widget compiles cleanly to all 4 targets (Web, RN, SwiftUI, Jetpack Glance)', () => {
  const web = compile(statusSource)
  assert.equal(web.length, 1)
  assert.deepEqual(
    web[0].diagnostics.filter((d) => d.severity === 'error'),
    [],
  )
  assert.match(web[0].jsx, /<section/)

  const rn = compileNative(statusSource)
  assert.equal(rn.length, 1)
  assert.deepEqual(
    rn[0].diagnostics.filter((d) => d.severity === 'error'),
    [],
  )
  assert.match(rn[0].jsx, /<View/)

  const [swift] = compileWidget(statusSource, { target: 'swiftui' })
  assert.ok(swift)
  assert.deepEqual(swift.diagnostics, [])
  assert.equal(swift.componentName, 'FlightStatusWidget')
  assert.equal(swift.dataTypeName, 'FlightStatusData')
  assert.equal(swift.propCount, 6)
  assertBalancedDelimiters(swift.code, 'SwiftUI FlightStatusWidget')
  assert.match(swift.code, /import SwiftUI/)
  assert.match(swift.code, /public struct RouteLeg: Codable, Hashable, Sendable/)
  assert.match(swift.code, /public struct FlightStatusData: Codable, Hashable, Sendable/)
  assert.match(swift.code, /@Environment\(\\\.colorScheme\) private var colorScheme/)
  assert.match(swift.code, /ForEach\(data\.legs, id: \\\.id\)/)
  assert.match(swift.code, /if let note = data\.note, !note\.isEmpty/)
  assert.match(swift.code, /ProgressView\(value: Double\(data\.progress\), total: Double\(100\)\)/)
  assert.match(swift.code, /\.accessibilityElement\(children: \.combine\)/)
  assert.match(swift.code, /if let __hozoUrl = URL\(string: "hozo:\/\/flight\/details"\)/)

  const [glance] = compileWidget(statusSource, {
    target: 'glance',
    packageName: 'dev.hozo.widgets',
  })
  assert.ok(glance)
  assert.deepEqual(glance.diagnostics, [])
  assert.equal(glance.componentName, 'FlightStatusWidget')
  assert.equal(glance.dataTypeName, 'FlightStatusData')
  assert.equal(glance.propCount, 6)
  assertBalancedDelimiters(glance.code, 'Glance FlightStatusWidget')
  assert.match(glance.code, /package dev\.hozo\.widgets/)
  assert.match(glance.code, /data class RouteLeg\(/)
  assert.match(glance.code, /data class FlightStatusData\(/)
  assert.match(glance.code, /DayNightColorProvider\(/)
  assert.match(glance.code, /data\.legs\.forEachIndexed/)
  assert.match(glance.code, /data\.note\?\.takeIf \{ it\.isNotEmpty\(\) \}\?\.let \{ note ->/)
  assert.match(glance.code, /LinearProgressIndicator\(/)
  assert.match(glance.code, /actionStartActivity\(Intent\(Intent\.ACTION_VIEW, Uri\.parse\(/)
  for (const imp of glance.imports) {
    assert.ok(ALLOWED_GLANCE_IMPORTS.has(imp), `Unexpected Glance 1.1 import: ${imp}`)
  }
})

test('rich WidgetKit SwiftUI features lower cleanly while Glance explicitly diagnoses RemoteViews gaps', () => {
  const [swift] = compileWidget(richSource, { target: 'swiftui' })
  assert.ok(swift)
  assert.deepEqual(swift.diagnostics, [])
  assertBalancedDelimiters(swift.code, 'SwiftUI BatteryLiveWidget')
  assert.match(swift.code, /LinearGradient\(stops:/)
  assert.match(swift.code, /UnevenRoundedRectangle\(/)
  assert.match(swift.code, /\.shadow\(/)
  assert.match(swift.code, /\.overlay \{ UnevenRoundedRectangle/)
  assert.match(swift.code, /Image\(systemName: "bolt\.fill"\)/)
  assert.match(swift.code, /\.accessibilityAddTraits\(\.isHeader\)/)
  assert.match(swift.code, /\.monospacedDigit\(\)/)
  assert.match(swift.code, /if let __hozoUrl = URL\(string: data\.detailHref\)/)

  const [glance] = compileWidget(richSource, { target: 'glance' })
  assert.ok(glance)
  const msgs = glance.diagnostics.map((d) => d.message)
  assert.ok(
    msgs.some((m) => m.includes('shadow')),
    `expected Glance shadow diagnostic: ${msgs.join(' | ')}`,
  )
  assert.ok(
    msgs.some((m) => m.includes('border')),
    `expected Glance border diagnostic: ${msgs.join(' | ')}`,
  )
  assert.ok(
    msgs.some((m) => m.includes('Gradient')),
    `expected Glance gradient diagnostic: ${msgs.join(' | ')}`,
  )
  assert.ok(
    msgs.some((m) => m.includes('FontWeight')),
    `expected Glance FontWeight diagnostic: ${msgs.join(' | ')}`,
  )
  assert.ok(
    msgs.some((m) => m.includes('heading()')),
    `expected Glance TalkBack heading() a11y warning: ${msgs.join(' | ')}`,
  )
})

test('negative controls refuse hooks, handlers, foreign components, helper calls, remote images, and mutation on both targets', () => {
  for (const target of ['swiftui', 'glance']) {
    const components = compileWidget(negativeSource, { target })
    const byName = new Map(components.map((c) => [c.componentName, c]))

    const hooks = byName.get('HooksNegativeWidget')
    assert.ok(hooks, `${target}: missing HooksNegativeWidget`)
    const hookMsgs = hooks.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message)
    assert.ok(
      hookMsgs.some((m) => m.includes('useState')),
      `${target}: missing useState error: ${hookMsgs.join(' | ')}`,
    )
    assert.ok(
      hookMsgs.some((m) => m.includes('useEffect')),
      `${target}: missing useEffect error: ${hookMsgs.join(' | ')}`,
    )
    assert.ok(
      hookMsgs.some((m) => m.includes('Pressable') || m.includes('event handler')),
      `${target}: missing Pressable/handler error: ${hookMsgs.join(' | ')}`,
    )

    const foreign = byName.get('ForeignAndHelperNegativeWidget')
    assert.ok(foreign, `${target}: missing ForeignAndHelperNegativeWidget`)
    const foreignMsgs = foreign.diagnostics
      .filter((d) => d.severity === 'error')
      .map((d) => d.message)
    assert.ok(
      foreignMsgs.some((m) => m.includes('arbitrary JS function calls')),
      `${target}: missing helper call error: ${foreignMsgs.join(' | ')}`,
    )
    assert.ok(
      foreignMsgs.some((m) => m.includes('CustomBadge')),
      `${target}: missing foreign component error: ${foreignMsgs.join(' | ')}`,
    )
    assert.ok(
      foreignMsgs.some((m) => m.includes('remote HTTP(S)')),
      `${target}: missing remote HTTP image error: ${foreignMsgs.join(' | ')}`,
    )

    const mutation = byName.get('ImperativeMutationNegativeWidget')
    assert.ok(mutation, `${target}: missing ImperativeMutationNegativeWidget`)
    const mutMsgs = mutation.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message)
    assert.ok(
      mutMsgs.some((m) => m.includes('Mutable `let`/`var`')),
      `${target}: missing mutable let error: ${mutMsgs.join(' | ')}`,
    )
  }
})

test('generated SwiftUI widgets pass real Apple swiftc -typecheck when running on macOS', () => {
  if (!hasSwiftc()) {
    return
  }
  const [statusSwift] = compileWidget(statusSource, { target: 'swiftui' })
  const [richSwift] = compileWidget(richSource, { target: 'swiftui' })
  const dir = mkdtempSync(path.join(tmpdir(), 'hozo-widget-swiftc-'))
  try {
    const f1 = path.join(dir, 'FlightStatusWidget.swift')
    const f2 = path.join(dir, 'BatteryLiveWidget.swift')
    writeFileSync(f1, statusSwift.code, 'utf8')
    writeFileSync(f2, richSwift.code, 'utf8')
    execFileSync('xcrun', ['swiftc', '-typecheck', '-parse-as-library', f1, f2], {
      encoding: 'utf8',
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
