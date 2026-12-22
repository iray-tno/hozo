import { compile, compileNative } from '@hozo/compiler'

interface Mutation {
  name: string
  code: string
  control: string
  edit: [string, string]
  setup?: string
}

// Each edit changes one fact. Keeping the rest of the tree identical lets
// us distinguish a new finding from a warning already on the control.
const mutations: Mutation[] = [
  {
    name: 'blank input name',
    code: 'A11Y_MISSING_ACCESSIBLE_NAME',
    control: '<TextInput accessibilityLabel="Email" />',
    edit: ['Email', '  '],
  },
  {
    name: 'visible label missing from the name',
    code: 'A11Y_LABEL_NOT_IN_NAME',
    control: '<Button onPress={go} aria-label="Save draft">Save</Button>',
    edit: ['Save draft', 'Send draft'],
  },
  {
    name: 'positive tab order',
    code: 'A11Y_POSITIVE_TAB_INDEX',
    control: '<Pressable role="button" aria-label="Go" tabIndex={0} onPress={go}>Go</Pressable>',
    edit: ['tabIndex={0}', 'tabIndex={1}'],
  },
  {
    name: 'skipped heading level',
    code: 'A11Y_HEADING_LEVEL_SKIPPED',
    control: '<View><Heading level={1}>Guide</Heading><Heading level={2}>Setup</Heading></View>',
    edit: ['level={2}', 'level={3}'],
  },
  {
    name: 'missing checkbox state',
    code: 'ARIA_INCOMPLETE_PATTERN',
    control: '<View role="checkbox" aria-label="Share" aria-checked={false} />',
    edit: [' aria-checked={false}', ''],
  },
  {
    name: 'mixed switch state',
    code: 'ARIA_INVALID_VALUE',
    control:
      '<View accessibilityRole="switch" accessibilityLabel="Wifi" accessibilityState={{ checked: true }} />',
    edit: ['checked: true', 'checked: "mixed"'],
  },
  {
    name: 'value beyond the upper bound',
    code: 'ARIA_INVALID_VALUE',
    control:
      '<View role="slider" aria-label="Volume" accessibilityValue={{ min: 0, max: 10, now: 10 }} />',
    edit: ['now: 10', 'now: 11'],
  },
  {
    name: 'state disallowed on a button',
    code: 'ARIA_PROP_NOT_ALLOWED',
    control:
      '<View role="button" aria-label="Go" accessibilityState={{ disabled: true }}>Go</View>',
    edit: ['disabled', 'selected'],
  },
  {
    name: 'duplicate sibling IDs',
    code: 'A11Y_DUPLICATE_ID',
    control: '<View><Text nativeID="first">A</Text><Text nativeID="second">B</Text></View>',
    edit: ['second', 'first'],
  },
  {
    name: 'detached label',
    code: 'A11Y_UNRESOLVED_ID',
    setup: 'const id = useId()',
    control: '<View><Text nativeID={id}>Name</Text><TextInput aria-labelledby={id} /></View>',
    edit: [' nativeID={id}', ''],
  },
]

function moduleSource(jsx: string, setup = ''): string {
  return `import { useId } from 'react'
import { View, Text, TextInput, Pressable, Heading, Button } from '@hozo/core'
export function C({ go, show }) {
  ${setup}
  return (${jsx})
}`
}

type Output = { diagnostics: { code: string }[] }[]

export function measureMutations(
  compileSource: (source: string) => Output,
  cases: Mutation[] = mutations,
) {
  const counts = { cases: cases.length, hits: 0, misses: 0, falsePositives: 0, missingOutput: 0 }
  const failures: string[] = []
  const codes = (source: string) => compileSource(source)[0]?.diagnostics.map((d) => d.code)
  for (const { name, code, control, edit, setup } of cases) {
    const [from, to] = edit
    if (!from || from === to || control.split(from).length !== 2) {
      throw new Error(`${name}: expected one unambiguous edit`)
    }
    const before = codes(moduleSource(control, setup))
    const mutated = control.replace(from, () => to)
    const after = codes(moduleSource(mutated, setup))
    if (before?.length) {
      counts.falsePositives++
      failures.push(`${name}: control raised ${before.join(', ')}`)
    }
    if (!before || !after) {
      counts.missingOutput++
      failures.push(`${name}: no component for ${!before ? 'control' : 'mutation'}`)
    } else if (!before.includes(code) && after.includes(code)) {
      counts.hits++
    } else {
      counts.misses++
      failures.push(`${name}: expected a new ${code}, got ${after.join(', ') || 'nothing'}`)
    }
  }
  return { counts, failures }
}

// A single iteration keeps the clean literal IDs unique. Wrapping the
// whole pair preserves the edit and the relationships inside each arm.
function wrapped(wrap: (jsx: string) => string) {
  return mutations.map((mutation) => ({
    ...mutation,
    control: `<View>{${wrap(mutation.control)}}</View>`,
  }))
}

export function measureA11yMutations() {
  const logical = wrapped((jsx) => `show && (${jsx})`)
  const ternary = wrapped((jsx) => `show ? (${jsx}) : null`)
  const map = wrapped((jsx) => `[0].map(() => (${jsx}))`)
  return {
    a11yMutationsWeb: measureMutations(compile),
    a11yMutationsNative: measureMutations(compileNative),
    a11yMutationsLogicalWeb: measureMutations(compile, logical),
    a11yMutationsLogicalNative: measureMutations(compileNative, logical),
    a11yMutationsTernaryWeb: measureMutations(compile, ternary),
    a11yMutationsTernaryNative: measureMutations(compileNative, ternary),
    a11yMutationsMapWeb: measureMutations(compile, map),
    a11yMutationsMapNative: measureMutations(compileNative, map),
  }
}
