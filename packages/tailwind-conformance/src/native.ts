// Native-side coverage. Deliberately *not* a fidelity check: Tailwind is
// CSS, so it can only be ground truth for the Web lowering. Nothing
// authoritative defines what `p-4` should be in React Native, so there's
// nothing to diff against -- only what Hozo does with each utility.
//
// The distinction that matters here is between a gap Hozo *knows about*
// and one it doesn't. Refusing `grid` by name is a supportable answer;
// quietly emitting nothing is the failure mode this project keeps trying
// to avoid, so the two are counted separately rather than lumped together
// as "unsupported".

import { compileNative } from '@hozo/compiler'

export type NativeVerdict = 'COVERED' | 'REFUSED' | 'SILENT' | 'NO_OP'

/**
 * Utilities whose effect React Native already has by default, so lowering
 * them to nothing honours them rather than dropping them.
 *
 * Separated from SILENT because the two look identical from outside -- no
 * style, no diagnostic -- and mean opposite things. Leaving them in the
 * silent count would make that number read "unexplained" when it should
 * read "unaccounted for", which is the number that has to stay at zero for
 * the refuse-loudly discipline to mean anything.
 *
 * Each entry needs its reason, for the same reason `ACCEPTED_DIFFERENCES`
 * does: an unexplained allowlist is where a real drop goes to hide.
 */
const DELIBERATE_NO_OPS: Record<string, string> = {
  'resize-none':
    'React Native has no user-resize handle; disabling it already holds, unlike resize-x/y/both',
  'whitespace-normal':
    "React Native's Text wraps by default, so this asks for what it already does",
  'whitespace-pre-wrap':
    "React Native's Text already keeps newlines and runs of spaces, so this asks for what it already does (decision 016)",
  'line-clamp-none':
    'not clamping is the absence of `numberOfLines`, not a value for it -- there is no prop to emit',
}

export interface NativeComparison {
  candidate: string
  verdict: NativeVerdict
  detail?: string
  /**
   * The diagnostic code behind a REFUSED verdict. The two codes make very
   * different claims -- WEB_ONLY says the platform cannot do this at all,
   * NOT_WIRED says Hozo hasn't built it yet -- and only the first
   * is a claim about React Native that can be checked against React Native.
   */
  code?: string
  /**
   * Set when a utility lowers in some probe contexts but is refused in
   * others. Counting it as covered answers "is this usable on Native",
   * but writing it in the wrong place still fails the build -- so the
   * restriction has to be reported, not folded into the number.
   */
  restrictedTo?: string[]
}

/// Diagnostic codes that mean "Hozo knows it can't render this, and says
/// so". All count as REFUSED, since the distinction this report draws is
/// named-gap vs. silent-gap, not error vs. warning:
/// - WEB_ONLY: impossible on the platform (Yoga has no grid).
/// - NOT_WIRED: possible, not built yet (`dark:`, `placeholder-*`).
/// - UNREADABLE_ARBITRARY_VALUE: the value could not be read at all, on
///   either platform. It was missing from this list, so twelve
///   `transition-[…]` candidates that raise it were counted as silent --
///   the compiler saying exactly the right thing and the report calling
///   it silence.
const NAMED_GAPS = new Set([
  'WEB_ONLY_PROPERTY_ON_NATIVE',
  'NOT_WIRED_ON_NATIVE',
  'UNREADABLE_ARBITRARY_VALUE',
])

/// Whether a utility works can depend on where it's written, so each
/// candidate is tried in several places and counts as covered if *any* of
/// them works -- the question is "can this be used on Native at all", not
/// "does it work on a bare View".
///
/// - `View` / `Text`: truncation lowers to `numberOfLines`, which only
///   exists on `Text`.
/// - `first child`: `first:` is resolved from the element's position in
///   the JSX tree, which only exists for a child. Probing it only at the
///   root would measure the one context where `:first-child` is
///   meaningless anyway.
///
/// Every context wraps the JSX in a function component, because some
/// utilities only work there: `dark:` and the breakpoints compile to a
/// React hook, and a hook needs a statement position inside a component.
/// Probing at module scope would score them covered while a real build of
/// that same source refuses them.
const VALIDATION_VARIANTS = new Set([
  'required',
  'not-required',
  'optional',
  'invalid',
  'not-invalid',
  'valid',
  'user-invalid',
  'not-user-invalid',
  'user-valid',
])

const FORM_OR_FIELD_VARIANTS = new Set([
  'read-only',
  'not-read-only',
  'placeholder-shown',
  'placeholder',
  'selection',
  ...VALIDATION_VARIANTS,
])

const SUBTREE_VARIANTS = new Set(['*', '**'])

const SECOND_CHILD_VARIANTS = new Set(['even', 'not-first'])
const THIRD_CHILD_VARIANTS = new Set(['nth-3', 'last', 'odd', 'nth-[2n+1]'])

function isAmbientVariant(token: string): boolean {
  const inner = token.startsWith('not-') ? token.slice(4) : token
  return (
    inner === 'dark' ||
    inner === 'sm' ||
    inner === 'md' ||
    inner === 'lg' ||
    inner === 'xl' ||
    inner === '2xl' ||
    inner === 'motion-safe' ||
    inner === 'motion-reduce' ||
    inner === 'portrait' ||
    inner === 'landscape' ||
    inner === 'ltr' ||
    inner === 'rtl' ||
    inner === 'contrast-more' ||
    inner === 'contrast-less' ||
    inner === 'forced-colors' ||
    inner === 'print' ||
    inner === 'noscript' ||
    inner === 'inverted-colors' ||
    inner.startsWith('min-') ||
    inner.startsWith('max-') ||
    inner.startsWith('@')
  )
}

function variantTokens(candidate: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < candidate.length; i++) {
    const ch = candidate[i]
    if (ch === '[' || ch === '(') depth++
    else if ((ch === ']' || ch === ')') && depth > 0) depth--
    else if (ch === ':' && depth === 0) {
      parts.push(candidate.slice(start, i))
      start = i + 1
    }
  }
  return parts
}

function hasSubtreeVariant(candidate: string): boolean {
  return variantTokens(candidate).some((v) => SUBTREE_VARIANTS.has(v))
}

const TEXT_INPUT_FOCUS_VARIANTS = new Set([
  'focus',
  'not-focus',
  'focus-visible',
  'not-focus-visible',
])

function hasFormOrFieldVariant(candidate: string): boolean {
  return variantTokens(candidate).some((v) => FORM_OR_FIELD_VARIANTS.has(v))
}

function isStackedFormCandidate(candidate: string): boolean {
  const tokens = variantTokens(candidate)
  if (
    tokens.some((v) => SUBTREE_VARIANTS.has(v)) ||
    !tokens.some((v) => FORM_OR_FIELD_VARIANTS.has(v))
  ) {
    return false
  }
  // Single form/field variants (including beside ambient queries or TextInput's
  // own focus states) already match `TextInput`, `TextInput with readOnly`, and
  // `TextInput with a placeholder and a value`. Only combinations adding a
  // second non-focus driver need the multi-driver grouped TextInput contexts.
  return tokens.filter((v) => !isAmbientVariant(v) && !TEXT_INPUT_FOCUS_VARIANTS.has(v)).length >= 2
}

function needsSecondChildOrPeer(tokens: string[]): boolean {
  return tokens.some((v) => SECOND_CHILD_VARIANTS.has(v) || v.startsWith('peer-'))
}

function needsThirdChild(tokens: string[]): boolean {
  return tokens.some((v) => THIRD_CHILD_VARIANTS.has(v))
}

function isStackedInteractiveCandidate(candidate: string): boolean {
  const tokens = variantTokens(candidate)
  if (
    tokens.length < 2 ||
    tokens.some(
      (v) =>
        v === 'backdrop' ||
        v === 'starting' ||
        v === 'marker' ||
        v === 'first-letter' ||
        SUBTREE_VARIANTS.has(v) ||
        FORM_OR_FIELD_VARIANTS.has(v),
    )
  ) {
    return false
  }
  // Only needed when at least two non-ambient drivers are combined (e.g.
  // `hover:disabled:`, `group-hover:peer-hover:`, `first:hover:`). Single
  // elemental variants stacked with ambient queries already match the
  // single-driver contexts above.
  return tokens.filter((v) => !isAmbientVariant(v)).length >= 2
}

const PROBE_CONTEXTS = [
  {
    name: 'View',
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return <View className="${candidate}">x</View>\n}\n`,
  },
  {
    name: 'Text',
    render: (candidate: string) =>
      `import { Text } from '@hozo/core'\n` +
      `export function C() {\n  return <Text className="${candidate}">x</Text>\n}\n`,
  },
  {
    // Named line-height and letter-spacing scales are relative to the
    // current font size. RN stores absolute numbers, so this context proves
    // Hozo can resolve them when that size is inherited from an ancestor.
    name: 'Text inheriting text-lg',
    render: (candidate: string) =>
      `import { View, Text } from '@hozo/core'\n` +
      `export function C() {\n` +
      `  return <View className="text-lg"><Text className="${candidate}">x</Text></View>\n}\n`,
  },
  {
    // `disabled:` has a real driver only when the element also has a
    // disabled prop. Probing it exclusively on View/Text made a supported
    // conditional style look globally refused, unlike the target-aware
    // TextInput and first-child probes below.
    name: 'disabled Button',
    render: (candidate: string) =>
      `import { Button } from '@hozo/core'\n` +
      `export function C() {\n  return <Button disabled={true} className="${candidate}">x</Button>\n}\n`,
  },
  {
    // Hover and focus are event-driven on Native. Hozo intentionally
    // wires them only where those events have interactive semantics,
    // rather than adding state and handlers to every View in the app.
    name: 'Pressable',
    render: (candidate: string) =>
      `import { Pressable } from '@hozo/core'\n` +
      `export function C() {\n` +
      `  return <Pressable accessibilityRole="button" className="${candidate}">x</Pressable>\n}\n`,
  },
  {
    // `placeholder-*` only means anything where a placeholder exists, and
    // React Native carries that colour as a prop on this component rather
    // than as a style on anything -- so a probe set without a TextInput
    // can only ever report those 291 as unusable.
    //
    // Labelled, because the compiler warns about a field with no
    // accessible name and the probe should be testing the utility rather
    // than tripping that.
    name: 'TextInput',
    render: (candidate: string) =>
      `import { TextInput } from '@hozo/core'\n` +
      `export function C() {\n` +
      `  return <TextInput className="${candidate}" accessibilityLabel="Field" />\n}\n`,
  },
  {
    // Read-only styling needs an explicit driver, not an assumed default.
    // A dynamic prop keeps both directions observable; a static true probe
    // would make not-read-only a known-false, intentionally unused style.
    name: 'TextInput with readOnly',
    render: (candidate: string) =>
      `import { TextInput } from '@hozo/core'\n` +
      `export function C({ locked }) {\n` +
      `  return <TextInput readOnly={locked} className="${candidate}" accessibilityLabel="Field" />\n}\n`,
  },
  {
    // `placeholder-shown:` is read from the field's `placeholder` and
    // `value`. A field with no placeholder never shows one, and one with no
    // value cannot be read at all, so neither TextInput above could answer.
    name: 'TextInput with a placeholder and a value',
    render: (candidate: string) =>
      `import { TextInput } from '@hozo/core'\n` +
      `export function C({ text }) {\n` +
      `  return <TextInput placeholder="Email" value={text} className="${candidate}" accessibilityLabel="Field" />\n}\n`,
  },
  {
    // `required:`, `invalid:`, and `user-invalid:` (plus their inverses) need
    // authored `required` / `aria-invalid` props on TextInput. Gated to those
    // variants so single-driver read-only/placeholder probes keep their exact
    // restricted context sets.
    name: 'TextInput with required and aria-invalid',
    appliesTo: (candidate: string) =>
      !hasSubtreeVariant(candidate) &&
      variantTokens(candidate).some((v) => VALIDATION_VARIANTS.has(v)),
    render: (candidate: string) =>
      `import { TextInput } from '@hozo/core'\n` +
      `export function C({ req, err }) {\n` +
      `  return <TextInput required={req} aria-invalid={err} className="${candidate}" accessibilityLabel="Field" />\n}\n`,
  },
  {
    // `*:` and `**:` hand their style to the element's *children*, and
    // every other context here has only a text child -- which becomes an
    // inserted `Text` and is not what a subtree selector reaches. So they
    // produced nothing, correctly, and the probe had no way to tell that
    // from producing nothing incorrectly.
    //
    // 744 of the 939 silences the repaired check first reported were
    // this: a measurement with no place to put the answer, not a compiler
    // that dropped it.
    // Three children, one of them holding a child of its own and one of
    // them empty, because the subtree variants stack with the structural
    // ones: `*:even:` needs a second child to be even, `*:nth-3:` needs a
    // third, `*:empty:` needs one with nothing in it, and `*:**:` needs a
    // grandchild. A single child answered none of those, and each came
    // back as silence -- correct output with nowhere to appear.
    // One child, because `*:only:` wants the opposite of what the context
    // below wants: with three children none of them is an only child, and
    // with one there is no second to be even or third to be third. Two
    // contexts rather than a cleverer single one -- a candidate covered in
    // either is covered, which is what the aggregate already means.
    name: 'parent of one element',
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return (\n    <View className="${candidate}">\n` +
      `      <View>x</View>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'parent of elements',
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return (\n    <View className="${candidate}">\n` +
      `      <View>x</View>\n` +
      `      <View><View>y</View></View>\n` +
      `      <View />\n    </View>\n  )\n}\n`,
  },
  {
    // `aria-checked:`, `aria-expanded:`, `aria-selected:` and `aria-busy:`
    // read React Native's accessibilityState, so they have a driver only
    // where the element carries one. Without this context every one of
    // them was refused for want of a state the probe never gave it.
    name: 'Pressable with accessibilityState',
    render: (candidate: string) =>
      `import { Pressable } from '@hozo/core'\n` +
      `export function C({ on }) {\n` +
      `  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} className="${candidate}">x</Pressable>\n}\n`,
  },
  {
    // `data-open:` and `data-[state=open]:` read authored `data-*` props on
    // the element on Native, so they have a driver only where the element
    // carries those props.
    name: 'View with data attributes',
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C({ open, state }) {\n` +
      `  return <View data-open={open ? '' : undefined} data-state={state} className="${candidate}">x</View>\n}\n`,
  },
  {
    // `group-*:` styles an element by the state of a `group` ancestor, so
    // it needs one. Wrapped in a View so the group itself has a known sibling
    // position for `group-first:` (matching the `first child` probe below). A
    // View child reads the same state, so probing one too covered no case
    // this Text did not.
    name: 'Text in a group Pressable',
    render: (candidate: string) =>
      `import { View, Pressable, Text } from '@hozo/core'\n` +
      `export function C({ on }) {\n` +
      `  return (\n    <View>\n      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Text className="${candidate}">x</Text>\n      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // `peer-*:` styles an element by the state of a preceding `peer` sibling
    // in the same parent, so it needs one.
    name: 'Text after a peer Pressable',
    render: (candidate: string) =>
      `import { View, Pressable, Text } from '@hozo/core'\n` +
      `export function C({ on }) {\n` +
      `  return (\n    <View>\n      <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `      <Text className="${candidate}">x</Text>\n    </View>\n  )\n}\n`,
  },
  {
    // `focus-within:`, `has-[:focus]:`, and `has-hover:` observe an
    // interactive descendant, so they require one inside the styled container.
    name: 'View with interactive child',
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C() {\n` +
      `  return (\n    <View className="${candidate}">\n      <Pressable accessibilityRole="button">x</Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // `even:`, `nth-2:` and `not-first:` resolve from the element's
    // position in the JSX tree; the first child below can answer none of
    // them.
    name: 'second child',
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return (\n    <View>\n      <View>a</View>\n` +
      `      <View className="${candidate}">x</View>\n      <View>c</View>\n    </View>\n  )\n}\n`,
  },
  {
    // `nth-3:`. The first child below is also an only child, so it already
    // answers `odd:` and `last:`.
    name: 'third child',
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return (\n    <View>\n      <View>a</View>\n      <View>b</View>\n` +
      `      <View className="${candidate}">x</View>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'first child',
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return (\n    <View>\n` +
      `      <View className="${candidate}">x</View>\n    </View>\n  )\n}\n`,
  },
  {
    // Parent elemental variants in front of `*:` / `**:` (`hover:*:`, `disabled:*:`,
    // `aria-expanded:*:`, `data-open:*:`, `group-hover:*:`, `peer-hover:*:`,
    // `first:*:`, `even:*:`, `nth-3:*:`, `only:*:`) need a parent that both carries
    // the driver and owns element children for `*:` / `**:` to style. Gated to
    // subtree candidates so unrelated utilities keep their existing probe set.
    name: 'Pressable parent of elements',
    appliesTo: (candidate: string) =>
      candidate.split(':').includes('*') || candidate.split(':').includes('**'),
    render: (candidate: string) =>
      `import { Pressable, View } from '@hozo/core'\n` +
      `export function C({ off, on }) {\n  return (\n` +
      `    <Pressable accessibilityRole="checkbox" disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} className="${candidate}">\n` +
      `      <View>x</View>\n      <View><View>y</View></View>\n      <View />\n    </Pressable>\n  )\n}\n`,
  },
  {
    name: 'grouped View parent of elements',
    appliesTo: (candidate: string) =>
      candidate.split(':').includes('*') || candidate.split(':').includes('**'),
    render: (candidate: string) =>
      `import { Pressable, View } from '@hozo/core'\n` +
      `export function C({ on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <View>x</View>\n          <View><View>y</View></View>\n          <View />\n        </View>\n` +
      `        <View>c</View>\n      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'only-child View parent',
    appliesTo: (candidate: string) =>
      candidate.split(':').includes('*') || candidate.split(':').includes('**'),
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return (\n    <View>\n` +
      `      <View className="${candidate}">\n        <View><View>y</View></View>\n      </View>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child View parent',
    appliesTo: (candidate: string) =>
      candidate.split(':').includes('*') || candidate.split(':').includes('**'),
    render: (candidate: string) =>
      `import { View } from '@hozo/core'\n` +
      `export function C() {\n  return (\n    <View>\n      <View>a</View>\n      <View>b</View>\n` +
      `      <View className="${candidate}">\n        <View>x</View>\n        <View><View>y</View></View>\n        <View />\n      </View>\n    </View>\n  )\n}\n`,
  },
  {
    // `backdrop:` styles a Dialog's modal scrim (`hozoBackdropStyle`) on
    // Native, so it has a driver only on a Dialog. Gated to candidates that
    // use `backdrop:` so unrelated utilities are not measured against Dialog's
    // modal host restrictions, matching `View with a transition` above.
    name: 'Dialog',
    appliesTo: (candidate: string) => variantTokens(candidate).includes('backdrop'),
    render: (candidate: string) =>
      `import { View, Pressable, Dialog } from '@hozo/core'\n` +
      `export function C({ on, open, state, onClose }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Dialog open={open} onClose={onClose} accessibilityLabel="Dialog" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'second-child Dialog after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return tokens.includes('backdrop') && needsSecondChildOrPeer(tokens)
    },
    render: (candidate: string) =>
      `import { View, Pressable, Dialog } from '@hozo/core'\n` +
      `export function C({ on, open, state, onClose }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <Dialog open={open} onClose={onClose} accessibilityLabel="Dialog" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child Dialog after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return tokens.includes('backdrop') && needsThirdChild(tokens)
    },
    render: (candidate: string) =>
      `import { View, Pressable, Dialog } from '@hozo/core'\n` +
      `export function C({ on, open, state, onClose }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View>b</View>\n` +
      `        <Dialog open={open} onClose={onClose} accessibilityLabel="Dialog" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // `starting:` is the frame an enter transition starts from, so it has a
    // driver only beside a `transition-*` class on the same element. With
    // no context carrying one, all of its cases were refused, each for want
    // of a transition the probe never wrote.
    //
    // Only for candidates that use it: a transition with nothing to start
    // from is itself refused on Native, so offering this context to every
    // candidate would turn all of them from covered-everywhere into
    // restricted, by measuring the transition instead of the candidate.
    name: 'View with a transition',
    appliesTo: (candidate: string) => variantTokens(candidate).includes('starting'),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <View disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="transition ${candidate}">\n` +
      `          <Pressable accessibilityRole="button">x</Pressable>\n` +
      `        </View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'second-child View with a transition after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return tokens.includes('starting') && needsSecondChildOrPeer(tokens)
    },
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="transition ${candidate}">\n` +
      `          <Pressable accessibilityRole="button">x</Pressable>\n` +
      `        </View>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child empty View with a transition after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return tokens.includes('starting') && (needsThirdChild(tokens) || tokens.includes('empty'))
    },
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View>b</View>\n` +
      `        <View disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="transition ${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'only-child empty View with a transition',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return tokens.includes('starting') && tokens.includes('empty')
    },
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <View disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="transition ${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // Stacked multi-driver combinations on interactive controls (`hover:disabled:`,
    // `hover:aria-*`, `hover:data-*`, `hover:group-*`, `hover:peer-*`, `focus-within:hover:`,
    // `has-hover:disabled:`, `group-*:peer-*`, `disabled:first:`, etc.) require
    // an element that carries those drivers simultaneously. Gated to multi-driver
    // stacked candidates so single-utility and single-driver probes stay fast.
    name: 'grouped Pressable with drivers',
    appliesTo: isStackedInteractiveCandidate,
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <Pressable accessibilityRole="button">c</Pressable>\n` +
      `        </Pressable>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'second-child grouped Pressable after peer',
    appliesTo: (candidate: string) =>
      isStackedInteractiveCandidate(candidate) && needsSecondChildOrPeer(variantTokens(candidate)),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <Pressable accessibilityRole="button">c</Pressable>\n` +
      `        </Pressable>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child grouped Pressable after peer',
    appliesTo: (candidate: string) =>
      isStackedInteractiveCandidate(candidate) && needsThirdChild(variantTokens(candidate)),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View>b</View>\n` +
      `        <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <Pressable accessibilityRole="button">c</Pressable>\n` +
      `        </Pressable>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'only-child empty grouped Pressable',
    appliesTo: (candidate: string) =>
      isStackedInteractiveCandidate(candidate) && variantTokens(candidate).includes('empty'),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'second-child empty grouped Pressable after peer',
    appliesTo: (candidate: string) =>
      isStackedInteractiveCandidate(candidate) && variantTokens(candidate).includes('empty'),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child empty grouped Pressable after peer',
    appliesTo: (candidate: string) =>
      isStackedInteractiveCandidate(candidate) &&
      variantTokens(candidate).includes('empty') &&
      needsThirdChild(variantTokens(candidate)),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View>b</View>\n` +
      `        <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // Stacked multi-driver combinations on form inputs (`read-only:placeholder-shown:`,
    // `disabled:read-only:`, `group-hover:placeholder:`, `peer-hover:selection:`,
    // `first:selection:`, `data-open:placeholder-shown:`, etc.).
    name: 'grouped TextInput with drivers',
    appliesTo: isStackedFormCandidate,
    render: (candidate: string) =>
      `import { View, Pressable, TextInput } from '@hozo/core'\n` +
      `export function C({ off, on, open, state, locked, text, req, err }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <TextInput disabled={off} readOnly={locked} required={req} aria-invalid={err} placeholder="Email" value={text} accessibilityLabel="Field" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'second-child grouped TextInput after peer',
    appliesTo: (candidate: string) =>
      isStackedFormCandidate(candidate) && needsSecondChildOrPeer(variantTokens(candidate)),
    render: (candidate: string) =>
      `import { View, Pressable, TextInput } from '@hozo/core'\n` +
      `export function C({ off, on, open, state, locked, text, req, err }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <TextInput disabled={off} readOnly={locked} required={req} aria-invalid={err} placeholder="Email" value={text} accessibilityLabel="Field" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child grouped TextInput after peer',
    appliesTo: (candidate: string) =>
      isStackedFormCandidate(candidate) && needsThirdChild(variantTokens(candidate)),
    render: (candidate: string) =>
      `import { View, Pressable, TextInput } from '@hozo/core'\n` +
      `export function C({ off, on, open, state, locked, text, req, err }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View>b</View>\n` +
      `        <TextInput disabled={off} readOnly={locked} required={req} aria-invalid={err} placeholder="Email" value={text} accessibilityLabel="Field" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // Subtree variants targeting interactive/driver-carrying children
    // (`*:hover:`, `*:disabled:`, `*:aria-*`, `*:data-*`, `*:focus-within:`,
    // `*:has-hover:`, `*:group-hover:`, `*:peer-hover:`, etc.).
    name: 'parent of interactive elements',
    appliesTo: hasSubtreeVariant,
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <Pressable className="peer" disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>\n` +
      `            <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>a</Pressable>\n` +
      `          </Pressable>\n` +
      `          <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>\n` +
      `            <Pressable disabled={off} accessibilityRole="checkbox" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>b</Pressable>\n` +
      `          </Pressable>\n` +
      `        </View>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // Flat peer children so `**:peer-hover:` / `**:peer-aria-expanded:` does
    // not recurse into grandchildren without a `.peer` sibling.
    name: 'parent of peer siblings',
    appliesTo: (candidate: string) =>
      hasSubtreeVariant(candidate) && variantTokens(candidate).some((v) => v.startsWith('peer-')),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ on }) {\n  return (\n    <View className="${candidate}">\n` +
      `      <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `      <View>a</View>\n` +
      `    </View>\n  )\n}\n`,
  },
  {
    name: 'parent of TextInput children',
    appliesTo: (candidate: string) =>
      hasSubtreeVariant(candidate) && hasFormOrFieldVariant(candidate),
    render: (candidate: string) =>
      `import { View, Pressable, TextInput } from '@hozo/core'\n` +
      `export function C({ off, on, open, state, locked, text, req, err }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <TextInput disabled={off} readOnly={locked} required={req} aria-invalid={err} placeholder="Email" value={text} accessibilityLabel="Field 1" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} />\n` +
      `          <TextInput disabled={off} readOnly={locked} required={req} aria-invalid={err} placeholder="Email" value={text} accessibilityLabel="Field 2" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} />\n` +
      `        </View>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'parent of Dialog children',
    appliesTo: (candidate: string) =>
      hasSubtreeVariant(candidate) && variantTokens(candidate).includes('backdrop'),
    render: (candidate: string) =>
      `import { View, Pressable, Dialog } from '@hozo/core'\n` +
      `export function C({ on, open, state, onClose }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <Dialog open={open} onClose={onClose} accessibilityLabel="Dialog" accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} />\n` +
      `        </View>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'parent of transitioning View children',
    appliesTo: (candidate: string) =>
      hasSubtreeVariant(candidate) && variantTokens(candidate).includes('starting'),
    render: (candidate: string) =>
      `import { View, Pressable } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <View className="transition" disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>a</View>\n` +
      `        </View>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // `marker:` synthesizes hidden `<Text>` bullets on `<ListItem>` (and
    // forwards from `<List>`). Gated to `marker:` candidates.
    name: 'ListItem',
    appliesTo: (candidate: string) =>
      !hasSubtreeVariant(candidate) && variantTokens(candidate).includes('marker'),
    render: (candidate: string) =>
      `import { View, Pressable, List, ListItem } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <List>\n` +
      `          <ListItem disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `            <Pressable accessibilityRole="button">x</Pressable>\n` +
      `          </ListItem>\n` +
      `        </List>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'second-child ListItem after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return (
        !hasSubtreeVariant(candidate) && tokens.includes('marker') && needsSecondChildOrPeer(tokens)
      )
    },
    render: (candidate: string) =>
      `import { View, Pressable, List, ListItem } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <List>\n` +
      `          <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `          <ListItem disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `            <Pressable accessibilityRole="button">x</Pressable>\n` +
      `          </ListItem>\n` +
      `          <ListItem>c</ListItem>\n` +
      `        </List>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child ListItem after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return !hasSubtreeVariant(candidate) && tokens.includes('marker') && needsThirdChild(tokens)
    },
    render: (candidate: string) =>
      `import { View, Pressable, List, ListItem } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <List>\n` +
      `          <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `          <ListItem>b</ListItem>\n` +
      `          <ListItem disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `            <Pressable accessibilityRole="button">x</Pressable>\n` +
      `          </ListItem>\n` +
      `        </List>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'empty ListItem',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return !hasSubtreeVariant(candidate) && tokens.includes('marker') && tokens.includes('empty')
    },
    render: (candidate: string) =>
      `import { View, Pressable, List, ListItem } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <List>\n` +
      `          <ListItem disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}" />\n` +
      `        </List>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'parent of ListItem children',
    appliesTo: (candidate: string) =>
      hasSubtreeVariant(candidate) && variantTokens(candidate).includes('marker'),
    render: (candidate: string) =>
      `import { View, Pressable, List, ListItem } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <List data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <ListItem disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>a</ListItem>\n` +
      `          <ListItem disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>b</ListItem>\n` +
      `        </List>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    // Stacked multi-driver combinations on Text for `first-letter:` (inline
    // text properties lower; layout/box utilities still refuse loudly).
    name: 'grouped Text with drivers',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return !hasSubtreeVariant(candidate) && tokens.includes('first-letter') && tokens.length >= 2
    },
    render: (candidate: string) =>
      `import { View, Pressable, Text } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Text disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">Hello</Text>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'second-child grouped Text after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return (
        !hasSubtreeVariant(candidate) &&
        tokens.includes('first-letter') &&
        needsSecondChildOrPeer(tokens)
      )
    },
    render: (candidate: string) =>
      `import { View, Pressable, Text } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <Text disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">Hello</Text>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'third-child grouped Text after peer',
    appliesTo: (candidate: string) => {
      const tokens = variantTokens(candidate)
      return (
        !hasSubtreeVariant(candidate) && tokens.includes('first-letter') && needsThirdChild(tokens)
      )
    },
    render: (candidate: string) =>
      `import { View, Pressable, Text } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View>b</View>\n` +
      `        <Text disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state} className="${candidate}">Hello</Text>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
  {
    name: 'parent of Text children',
    appliesTo: (candidate: string) =>
      hasSubtreeVariant(candidate) && variantTokens(candidate).includes('first-letter'),
    render: (candidate: string) =>
      `import { View, Pressable, Text } from '@hozo/core'\n` +
      `export function C({ off, on, open, state }) {\n  return (\n    <View>\n` +
      `      <Pressable className="group" accessibilityRole="checkbox" accessibilityState={{ checked: on }}>\n` +
      `        <Pressable className="peer" accessibilityRole="button" accessibilityState={{ expanded: on }}>p</Pressable>\n` +
      `        <View data-open={open ? '' : undefined} data-state={state} className="${candidate}">\n` +
      `          <Text disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>Hello</Text>\n` +
      `          <Text disabled={off} accessibilityState={{ checked: on, expanded: on, selected: on, busy: on }} data-open={open ? '' : undefined} data-state={state}>World</Text>\n` +
      `        </View>\n` +
      `        <View>c</View>\n` +
      `      </Pressable>\n    </View>\n  )\n}\n`,
  },
] as const

type ProbeContext = (typeof PROBE_CONTEXTS)[number]

function contextsFor(candidate: string): ProbeContext[] {
  return PROBE_CONTEXTS.filter(
    (context) => !('appliesTo' in context) || context.appliesTo(candidate),
  )
}

const baselineCache = new Map<string, ReturnType<typeof compileNative>[0]>()

function baselineFor(context: ProbeContext): ReturnType<typeof compileNative>[0] {
  if (!baselineCache.has(context.name)) {
    baselineCache.set(context.name, compileNative(context.render(''))[0])
  }
  return baselineCache.get(context.name)
}

function probe(candidate: string, context: ProbeContext): NativeComparison {
  const source = context.render(candidate)
  const results = compileNative(source)
  if (results.length === 0) {
    return { candidate, verdict: 'SILENT', detail: 'no component compiled' }
  }

  const [result] = results
  // The same context with nothing in the class attribute, so every check
  // below can ask whether the *candidate* produced something rather than
  // whether the file did.
  //
  // Without this the third context reported COVERED for every candidate
  // ever passed to it, including ones that are not classes at all. It
  // wraps the element in a `text-lg` ancestor to prove inheritance
  // resolves, and `results[0]` is that ancestor -- whose style is real
  // whatever the inner element carries. One context answering COVERED is
  // enough for the aggregate, so `silent` could not have been anything
  // but zero, and it was reported as "the one that has to stay at zero"
  // for as long as it has existed.
  const baseline = baselineFor(context)
  const refusals = result.diagnostics.filter((d) => NAMED_GAPS.has(d.code))

  // A refusal is checked first, and beats any partial output: it's a
  // build-stopping error, so the utility can't be used on Native at all
  // even if some of what it expands to did lower. `truncate` on a View is
  // exactly that -- its `overflow` lowers fine while the truncation itself
  // has nowhere to go, and calling it "covered" would claim a build that
  // in fact fails.
  if (refusals.length > 0) {
    return {
      candidate,
      verdict: 'REFUSED',
      code: refusals[0].code,
      detail: `[${refusals[0].severity}] ${refusals[0].message}`,
    }
  }
  // A prop counts as coverage too: RN expresses some CSS concepts that
  // way (`numberOfLines`), and the utility is honoured either way.
  // Against the baseline too: the context's own props -- a `Text` wrapper
  // the compiler inserts, an `accessibilityRole` a primitive carries --
  // are not this candidate's doing.
  const strip = (jsx: string) => jsx.replace(/\sstyle=\{[^}]*\}+/g, '')
  const emitsProp = strip(result.jsx) !== strip(baseline?.jsx ?? '')

  // A style entry counts only if it has declarations in it *and* the
  // rendered JSX references it. Both halves are load-bearing, and each was
  // wrong on its own:
  // - checking the StyleSheet alone (until 2026-08-15) scored every
  //   variant-prefixed utility as covered -- `hover:bg-blue-500` does
  //   produce a `hozo0_hover` entry, it just never reaches the element.
  // - checking the reference alone lets `whitespace-normal` through, which
  //   emits an empty `hozo0: {}` and a `style` prop pointing at it.
  // Against the baseline, not in absolute terms: what matters is what the
  // candidate added. A style entry the context would have produced anyway
  // is not evidence that this class lowered.
  const declarations = (styles: string) =>
    new Set(
      [...styles.matchAll(/^ {2}(\w+):\s*\{\n([\s\S]*?)^ {2}\},/gm)].flatMap(([, name, body]) =>
        (body ?? '')
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line !== '')
          .map((line) => `${name}|${line}`),
      ),
    )
  const before = declarations(baseline?.styles ?? '')
  const entries = [...result.styles.matchAll(/^ {2}(\w+):\s*\{\n([\s\S]*?)^ {2}\},/gm)]
  const nonEmpty = entries
    .filter(([, name, body]) =>
      (body ?? '')
        .split('\n')
        .map((line) => line.trim())
        .some((line) => line !== '' && !before.has(`${name}|${line}`)),
    )
    .map((m) => m[1])
  // `hozoStyles.`, not `styles.`: the emitter writes
  // `style={hozoStyles.hozo0}` and the capital S meant this substring
  // never matched, so `rendered` was empty for everything. It went
  // unnoticed because the `text-lg` context above was answering COVERED
  // for every candidate regardless -- two faults, each hiding the other.
  const unreferenced = nonEmpty.filter((name) => !result.jsx.includes(`hozoStyles.${name}`))
  const rendered = nonEmpty.filter((name) => result.jsx.includes(`hozoStyles.${name}`))

  // An inline style object counts too. Not everything can live in the
  // StyleSheet: a viewport-relative size changes when the device rotates,
  // and `StyleSheet.create` is evaluated once -- so `h-screen` compiles to
  // `style={{ height: __hozoViewport.height }}` with no entry to find.
  // Matches an object literal with at least one key inside a `style` prop,
  // so a bare `style={styles.hozo0}` doesn't qualify on its own.
  const inlineStyle = /style=\{\[?[^}]*\{\s*\w+:/.test(result.jsx)

  // A style that comes from a runtime hook counts too, and is neither of
  // the two above: `animate-spin` compiles to `style={__hozoAnim_spin}`,
  // which is not a StyleSheet entry and not an object literal, so it fell
  // through every check and read as silence. The binding is the evidence.
  const hookStyle =
    /style=\{\[?[^}]*__hozo/.test(result.jsx) && !/style=\{\[?[^}]*__hozo/.test(baseline?.jsx ?? '')

  if (rendered.length > 0 || inlineStyle || emitsProp || hookStyle) {
    return { candidate, verdict: 'COVERED' }
  }
  const noOp = DELIBERATE_NO_OPS[candidate]
  if (noOp && unreferenced.length === 0) {
    return { candidate, verdict: 'NO_OP', detail: noOp }
  }
  return {
    candidate,
    verdict: 'SILENT',
    detail: unreferenced.length
      ? `compiles to a style (${unreferenced.join(', ')}) that the JSX never references, and raises no diagnostic`
      : 'compiles to no style and raises no diagnostic',
  }
}

export function compareNativeCandidate(candidate: string): NativeComparison {
  const contexts = contextsFor(candidate)
  const attempts = contexts.map((context) => ({
    context: context.name,
    result: probe(candidate, context),
  }))

  const working = attempts.filter((a) => a.result.verdict === 'COVERED')
  if (working.length > 0) {
    const covered = working[0].result
    if (working.length === contexts.length) {
      return covered
    }
    // Works somewhere but not everywhere. Still covered, but the report
    // must say where -- otherwise the number quietly implies it works
    // anywhere, and using it in the wrong place is a build failure.
    return { ...covered, restrictedTo: working.map((a) => a.context) }
  }
  // Otherwise report the more informative verdict: a refusal names the
  // reason, silence doesn't.
  return attempts.find((a) => a.result.verdict === 'REFUSED')?.result ?? attempts[0].result
}
