import assert from 'node:assert/strict'
import test from 'node:test'
import { ownerFixtureShadow } from '../../../scripts/style-slots/owner-fixture.mjs'
import { createCompiler, prepareFinalTailwindContext } from './index.ts'
import { prepareOwnerLiteralCallers, previewOwnerLiteralCallers } from './owner-caller-plan.ts'

const options = {
  source: '@hozo/patterns',
  imported: 'BottomSheet',
  shadow: ownerFixtureShadow('BottomSheet.handle'),
  target: 'web' as const,
}
const caller = (props: string) =>
  `import {BottomSheet as Sheet} from '@hozo/patterns';export const App=()=> <Sheet ${props}/>`

// Controlled lifecycle descriptors, not independent CSS/Tailwind fidelity evidence.
function context(names = ['p-2']) {
  return prepareFinalTailwindContext(
    JSON.stringify({
      schema: 1,
      policy: 'tailwind-rule-signatures-v1',
      tailwindVersion: 'owner-web-lifecycle',
      fingerprint: 'a'.repeat(64),
      stylesheets: [],
      candidates: names.map((candidate, id) => ({
        id,
        candidate,
        status: 'described',
        firstRuleRank: null,
        rules: [
          {
            id,
            candidateId: id,
            variantOrder: '0',
            important: false,
            propertyOrder: [270],
            declarationCount: 1,
            shape: {
              kind: 'rule',
              selector: '.p-2',
              nodes: [{ kind: 'declaration', property: 'padding', important: false }],
            },
          },
        ],
      })),
    }),
  )
}

test('Web caller preparation keeps the real owner and authored inputs and namespaces each distinct recipe', () => {
  const compiler = createCompiler()
  const input = `#!/usr/bin/env node\n'use client';
import {BottomSheet as Sheet} from '@hozo/patterns';
export const A=()=> <><Sheet open handleStyle={author.value} handleClassName="p-2 hover:opacity-50"/><Sheet handleClassName="p-2 hover:opacity-50"/><Sheet handleClassName="p-4"/></>`
  const result = previewOwnerLiteralCallers(input, compiler, options)
  assert.deepEqual(result.diagnostics, [])
  assert.ok(result.findings.every((row) => row.disposition === 'prepared-literal'))
  assert.ok(result.code.startsWith("#!/usr/bin/env node\n'use client';"))
  assert.equal(result.code.split('author.value').length - 1, 1)
  assert.doesNotMatch(result.code, /react-native|StyleSheet|hozoHandleStyle|<View|<Pressable/)
  assert.doesNotMatch(result.css!, /hozo-view|\.hozo-0\b/)
  const names = [...result.code.matchAll(/handleClassName=\{"([^"]+)"\}/g)].map((row) => row[1])
  assert.equal(names.length, 3)
  assert.equal(names[0], names[1], 'identical literals share one emitted class recipe')
  assert.notEqual(names[0], names[2])
  for (const name of names) assert.ok(result.css!.includes(`.${name}`))
  assert.match(result.css!, /:hover/)
  assert.deepEqual(
    previewOwnerLiteralCallers(input, compiler, {
      ...options,
      sourceFile: '/another-checkout/Owner.tsx',
    }),
    result,
    'recipe content/CSS names do not contain absolute checkout paths',
  )
  const otherTheme = createCompiler({ colors: [], spacingPx: 7 })
  const changed = previewOwnerLiteralCallers(input, otherTheme, options)
  assert.notEqual(
    changed.code,
    result.code,
    'same source under a different CSS recipe cannot collide',
  )
  assert.match(changed.css!, /padding-top: 14px/)
  assert.equal(previewOwnerLiteralCallers(result.code, compiler, options).code, result.code)
})

test('unsafe, opaque, incomplete and foreign Web callers retain the whole authored input without orphan CSS', () => {
  const compiler = createCompiler()
  for (const props of [
    'handleClassName={input.value}',
    'handleClassName="p-2 unknown-owner-class"',
    'handleClassName="p-2" {...rest}',
    'handleClassName="p-2" hozoHandleStyle={own}',
    // A project's class would be carried with `p-2` beside it, and a radius
    // the theme lacks is the name of one.
    // biome-ignore lint/suspicious/noTemplateCurlyInString: authored TSX fixture
    'handleClassName={`my-card p-2 ${input.value}`}',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: authored TSX fixture
    'handleClassName={`p-2 rounded-card ${input.value}`}',
  ]) {
    const input = caller(props)
    const result = previewOwnerLiteralCallers(input, compiler, options)
    assert.equal(result.code, input)
    assert.equal(result.css, '')
    assert.equal(result.findings[0]!.disposition, 'retained')
  }
  const foreign = caller('handleClassName="p-2"').replace('@hozo/patterns', 'foreign')
  assert.equal(previewOwnerLiteralCallers(foreign, compiler, options).code, foreign)
  assert.throws(
    () =>
      previewOwnerLiteralCallers(foreign, compiler, {
        ...options,
        target: 'invalid' as 'web',
      }),
    /Unsupported owner caller target/,
  )
})

/** The value a caller's class prop was given, run with `scope`. */
const evaluate = (code: string, scope: Record<string, unknown>) => {
  const [, value] = code.match(/handleClassName=\{(.*)\}\/>/)!
  return new Function(...Object.keys(scope), `return ${value}`)(...Object.values(scope))
}

test("a Web caller's own classes are compiled where another part of the list is the program's", () => {
  const compiler = createCompiler()
  const own = 'p-2 hover:opacity-50'
  // biome-ignore-start lint/suspicious/noTemplateCurlyInString: authored TSX fixtures
  for (const list of [
    'cx(own, className)',
    '`${own} ${className}`',
    'className ? `${own} ${className}` : own',
  ]) {
    // biome-ignore-end lint/suspicious/noTemplateCurlyInString: authored TSX fixtures
    const input = `import {BottomSheet} from '@hozo/patterns';import {cx} from '@hozo/core';
const own = '${own}';
export const Sheet = ({className, ...rest}) => <BottomSheet {...rest} handleClassName={${list}}/>`
    const result = previewOwnerLiteralCallers(input, compiler, options)
    assert.deepEqual(result.diagnostics, [])
    assert.deepEqual(
      result.findings.map((row) => [row.disposition, row.reason]),
      [['prepared-mixed', undefined]],
    )
    // The caller's half stays a class of the candidate stylesheet, whose rule
    // for a marked element is above the component's and below its states'.
    const classes: string[] = evaluate(result.code, { className: 'p-6' }).split(' ')
    assert.equal(classes.length, 3, list)
    assert.equal(classes[0], 'hozo-candidate-owner')
    assert.match(classes[1]!, /^hozo-owner-[0-9a-f]+-r0-0$/)
    assert.equal(classes[2], 'p-6')
    assert.ok(result.css!.includes(`.${classes[1]} {`))
    assert.ok(result.css!.includes(`.${classes[1]}:hover`))
    assert.equal(
      evaluate(result.code, { className: undefined }),
      `hozo-candidate-owner ${classes[1]}`,
    )
    // Nothing of the module it was compiled in is left in the author's.
    assert.doesNotMatch(result.code, /Owner[^-]|__hozoCx|@hozo\/primitives/)
    assert.equal(previewOwnerLiteralCallers(result.code, compiler, options).css, '')
  }
})

test('a list is compiled when only a primitive would need more than the class', () => {
  // A primitive that scrolls gets a tab stop, and one with a bare `flex` is
  // told that it was a column already. A built component's element is its own.
  for (const own of ['max-h-60 overflow-y-auto', 'inline-flex items-center'])
    for (const [value, disposition] of [
      [JSON.stringify(own), 'prepared-literal'],
      [`{cx('${own}', pick)}`, 'prepared-mixed'],
    ]) {
      const input = `import {cx} from '@hozo/core';${caller(`handleClassName=${value}`)}`
      const result = previewOwnerLiteralCallers(input, createCompiler(), options)
      assert.equal(result.findings[0]!.disposition, disposition, value)
      assert.match(result.css!, /overflow-y: auto|display: inline-flex/)
      assert.doesNotMatch(result.code, /hozoScrollable|overflow-y-auto|inline-flex/)
    }
})

test('a list asks its conditions once and in order, and two lists of a module keep theirs apart', () => {
  const input = `import {BottomSheet} from '@hozo/patterns';import {cx} from '@hozo/core';
export const A = ({next, pick}) => <BottomSheet handleClassName={cx('p-2', next() ? 'm-2' : 'm-4', pick())}/>
export const B = ({next, pick}) => <BottomSheet handleClassName={cx('p-4', next() ? 'm-6' : 'm-8', pick())}/>`
  const result = previewOwnerLiteralCallers(input, createCompiler(), options)
  assert.deepEqual(
    result.findings.map((row) => row.disposition),
    ['prepared-mixed', 'prepared-mixed'],
  )
  const branches = result.code
    .split('\n')
    .slice(-2)
    .map((component) => {
      const asked: string[] = []
      const ask = (name: string, answer: unknown) => () => {
        asked.push(name)
        return answer
      }
      const classes: string[] = evaluate(component, {
        next: ask('next', true),
        pick: ask('pick', 'p-6'),
      }).split(' ')
      assert.deepEqual(asked, ['next', 'pick'])
      assert.equal(classes.at(-1), 'p-6')
      const branch = classes.find((name) => name.includes('-cond-'))!
      // A branch is chosen without adding weight, so that a caller's class
      // still beats it.
      assert.ok(result.css!.includes(`:where(.${branch})`), branch)
      return branch
    })
  // Both are the same distance into their list, which is what names a branch.
  assert.notEqual(branches[0], branches[1])
})

test('collected Web callers own one parse per distinct shape and consume the same supplied context once', () => {
  const compiler = createCompiler()
  const original = compiler.prepareWebModule.bind(compiler)
  const rows: { emitted: unknown[]; disposed: number }[] = []
  let failSecondShape = false
  compiler.prepareWebModule = (...args) => {
    const module = original(...args)
    const row = { emitted: [] as unknown[], disposed: 0 }
    rows.push(row)
    return {
      candidates: module.candidates,
      preview: () => module.preview(),
      emit(value) {
        row.emitted.push(value)
        if (failSecondShape && rows.indexOf(row) === 1) throw new Error('second Web shape failed')
        return module.emit(value)
      },
      dispose() {
        row.disposed++
        module.dispose()
      },
    }
  }
  compiler.compile = () => {
    throw new Error('no direct fallback')
  }
  compiler.compileNativeModule = () => {
    throw new Error('not a Native request')
  }
  const source = caller('handleClassName="p-2"')
  const retained = prepareOwnerLiteralCallers(source, compiler, options)
  assert.equal(rows.length, 2)
  assert.ok(rows.every((row) => row.emitted.length === 0))
  const exact = context()
  const output = retained.emit(exact)
  assert.equal(output.contextFingerprint, exact.fingerprint)
  assert.equal(output.findings[0]!.disposition, 'prepared-literal')
  assert.ok(output.css)
  assert.ok(
    rows.every((row) => row.emitted.length === 1 && row.emitted[0] === exact && row.disposed === 1),
  )
  assert.throws(() => retained.emit(exact), /already been emitted or disposed/)
  rows.length = 0
  const incomplete = prepareOwnerLiteralCallers(source, compiler, options)
  assert.throws(() => incomplete.emit(context([])), /did not collect p-2/)
  assert.ok(rows.every((row) => row.emitted.length === 0 && row.disposed === 1))
  rows.length = 0
  const discarded = prepareOwnerLiteralCallers(source, compiler, options)
  discarded.dispose()
  assert.ok(rows.every((row) => row.emitted.length === 0 && row.disposed === 1))
  rows.length = 0
  failSecondShape = true
  const failed = prepareOwnerLiteralCallers(source, compiler, options)
  assert.throws(() => failed.emit(exact), /second Web shape failed/)
  assert.ok(rows.every((row) => row.disposed === 1))
  assert.throws(() => failed.emit(exact), /already been emitted or disposed/)
})

test('a group or peer marker is kept on the prepared Web class, and a project class still retains the caller', () => {
  // They write no style and exist to be selected against, so preparing the
  // literal must not drop them -- and must not refuse it either.
  const compiler = createCompiler()
  const input = caller('handleClassName="p-2 group peer/field"')
  const result = previewOwnerLiteralCallers(input, compiler, options)
  assert.deepEqual(result.diagnostics, [])
  assert.equal(result.findings[0]!.disposition, 'prepared-literal')
  const [name] = [...result.code.matchAll(/handleClassName=\{"([^"]+)"\}/g)].map((row) => row[1])
  assert.match(name!, /^hozo-owner-[0-9a-f]+-r0-0 group peer\/field$/)
  assert.ok(result.css!.includes(`.${name!.split(' ')[0]}`))

  const mixed = caller('handleClassName="p-2 group my-card"')
  assert.equal(previewOwnerLiteralCallers(mixed, compiler, options).code, mixed)
})
