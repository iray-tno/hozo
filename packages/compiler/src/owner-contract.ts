// RFC010 shadow vocabulary, carried by manifest v2 and the v1 envelope.
// Parsing a declaration does not audit its host or authorize caller rewriting.
export const OWNER_SHADOW_VERSION = 'rfc010-owner-shadow-0'

type Gate = { eq: [string, boolean] } | { all: Gate[] } | { any: Gate[] }
export type OwnerFact =
  | 'disabled'
  | 'readOnly'
  | 'aria-selected'
  | 'aria-checked'
  | 'aria-disabled'
  | 'aria-invalid'
  | 'aria-required'
  | 'aria-expanded'
  | 'data-hozo-outside'
  | 'data-hozo-disabled'
  | 'data-hozo-range-start'
  | 'data-hozo-range-end'
  | 'data-hozo-in-range'
  | 'data-hozo-step'
  | 'data-hozo-step=increase'
  | 'data-hozo-step=decrease'
  | 'data-dragging'
  | 'data-collapsed'
  | 'data-hozo-state=open'
  | 'data-hozo-state=closed'
  | 'data-hozo-state=checked'
  | 'data-hozo-state=unchecked'
  | 'data-hozo-state=mixed'
  | 'data-code-mark'
  | 'data-code-mark=ins'
  | 'data-code-mark=del'
  | 'data-code-mark=mark'

export interface OwnerShape {
  id: string
  when: Gate
  nativeHost: 'Pressable' | 'View' | 'Text' | 'TextInput' | null
  webHost:
    | 'button'
    | 'div'
    | 'form'
    | 'label'
    | 'span'
    | 'textarea'
    | 'select'
    | 'table'
    | 'td'
    | 'section'
    | 'heading'
    | 'figure'
    | 'figcaption'
    | 'fieldset'
    | 'ol'
    | null
  events: ('pressed' | 'hovered' | 'focused' | 'focusVisible')[]
  /** Explicit preparation inputs, not inferred from a synthetic host. */
  inputs?: { facts: OwnerFact[]; splitText: boolean }
}

/** A bounded first slice, not yet the complete manifest-v2 schema. */
export interface ShadowOwnerContract {
  owner: string
  classProp: string
  /** A second list added in a state over another slot (decision 009, #3125). */
  state?: boolean
  /** A publisher's declaration, not proof or automatic routing authority. */
  audit: 'unknown' | 'audited'
  /** Symbolic booleans supplied by the owner; never JS expressions. */
  bindings: string[]
  abi: {
    /**
     * `null` where React Native has no such element, and also where it has one
     * that resolves its own class string as it is drawn. The shapes'
     * `nativeHost` tells the two apart: the second kind still needs to know
     * where a wrapper's caller begins (#3090).
     */
    nativePreparedProp: string | null
    webClassProp: string | null
    /** One interactive shape consumes this carrier; the original class stays. */
    nativePartial?: { prop: string; shape: string }
  }
  authoredStyles: { prop: string; order: number }[]
  shapes: OwnerShape[]
}

export interface OwnerContractShadow {
  schema: typeof OWNER_SHADOW_VERSION
  contracts: ShadowOwnerContract[]
}

function fail(at: string): never {
  throw new Error(`Invalid owner shadow: ${at}`)
}

function object(
  value: unknown,
  keys: string[],
  at: string,
  optional: string[] = [],
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(at)
  const record = value as Record<string, unknown>
  if (
    Object.keys(record).some((key) => !keys.includes(key) && !optional.includes(key)) ||
    !keys.every((key) => Object.hasOwn(record, key))
  )
    fail(`${at} fields`)
  return record
}

function list(value: unknown, max: number, at: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > max) fail(at)
  return value
}

function identifier(value: unknown, at: string): string {
  if (typeof value !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(value)) fail(at)
  return value
}

function unique(values: string[], at: string) {
  if (new Set(values).size !== values.length) fail(`${at} duplicate`)
}

/**
 * Data-only, size/depth/node-bounded reader. Unknown schemas/keys are errors,
 * not empty contracts. No package lookup, config execution or manifest fallback.
 */
export function parseOwnerContractShadow(text: string): OwnerContractShadow {
  if (text.length > 131_072) fail('size')
  let input: unknown
  try {
    input = JSON.parse(text)
  } catch {
    fail('JSON')
  }
  const root = object(input, ['schema', 'contracts'], 'root')
  if (root.schema !== OWNER_SHADOW_VERSION) fail('schema')
  const contracts = list(root.contracts, 128, 'contracts').map((value, index) => {
    const at = `contracts[${index}]`
    const contract = object(
      value,
      ['owner', 'classProp', 'audit', 'bindings', 'abi', 'authoredStyles', 'shapes'],
      at,
      ['state'],
    )
    if (Object.hasOwn(contract, 'state') && typeof contract.state !== 'boolean') fail(`${at}.state`)
    if (
      typeof contract.owner !== 'string' ||
      !/^[A-Za-z][A-Za-z0-9]*\.[A-Za-z][A-Za-z0-9]*$/.test(contract.owner)
    )
      fail(`${at}.owner`)
    identifier(contract.classProp, `${at}.classProp`)
    // Transport a recognized declaration without minting independent evidence.
    // No capture/lease/preparation capability is conferred by this string.
    if (contract.audit !== 'unknown' && contract.audit !== 'audited') fail(`${at}.audit`)
    const bindings = list(contract.bindings, 32, `${at}.bindings`).map((binding) =>
      identifier(binding, `${at}.binding`),
    )
    unique(bindings, `${at}.bindings`)
    let nodes = 0
    function gate(value: unknown, depth = 0): Gate {
      if (++nodes > 128 || depth > 8) fail(`${at}.gate budget`)
      if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${at}.gate`)
      const keys = Object.keys(value)
      if (keys.length !== 1) fail(`${at}.gate fields`)
      const op = keys[0]!
      const operand = (value as Record<string, unknown>)[op]
      if (op === 'eq') {
        if (
          !Array.isArray(operand) ||
          operand.length !== 2 ||
          !bindings.includes(operand[0]) ||
          typeof operand[1] !== 'boolean'
        )
          fail(`${at}.gate binding`)
        return { eq: [operand[0], operand[1]] }
      }
      if (op !== 'all' && op !== 'any') fail(`${at}.gate operator`)
      const children = list(operand, 32, `${at}.gate operands`).map((child) =>
        gate(child, depth + 1),
      )
      return op === 'all' ? { all: children } : { any: children }
    }
    const abi = object(contract.abi, ['nativePreparedProp', 'webClassProp'], `${at}.abi`, [
      'nativePartial',
    ])
    const nativePreparedProp =
      abi.nativePreparedProp === null
        ? null
        : identifier(abi.nativePreparedProp, `${at}.abi.nativePreparedProp`)
    if (nativePreparedProp !== null && !/^hozo[A-Z]/.test(nativePreparedProp))
      fail(`${at}.abi private carrier`)
    const webClassProp = abi.webClassProp === null ? null : (abi.webClassProp as string)
    if (webClassProp !== null && webClassProp !== contract.classProp) fail(`${at}.abi web carrier`)
    if (nativePreparedProp === null && webClassProp === null) fail(`${at}.abi empty carriers`)
    let nativePartial: ShadowOwnerContract['abi']['nativePartial']
    if (Object.hasOwn(abi, 'nativePartial')) {
      if (nativePreparedProp === null) fail(`${at}.abi native partial requires native carrier`)
      const partial = object(abi.nativePartial, ['prop', 'shape'], `${at}.abi native partial`)
      const prop = identifier(partial.prop, `${at}.abi native partial prop`)
      const shape = identifier(partial.shape, `${at}.abi native partial shape`)
      if (!/^hozo[A-Z]/.test(prop) || prop === nativePreparedProp || prop === contract.classProp)
        fail(`${at}.abi native partial carrier collision`)
      nativePartial = { prop, shape }
    }
    if (!Array.isArray(contract.authoredStyles) || contract.authoredStyles.length > 16)
      fail(`${at}.authoredStyles`)
    if (nativePreparedProp === null && contract.authoredStyles.length > 0)
      fail(`${at}.authoredStyles requires native carrier`)
    const authoredStyles = contract.authoredStyles.map((value) => {
      const author = object(value, ['prop', 'order'], `${at}.author`)
      const prop = identifier(author.prop, `${at}.author.prop`)
      if (
        prop === nativePreparedProp ||
        prop === contract.classProp ||
        prop === nativePartial?.prop
      )
        fail(`${at}.author carrier collision`)
      if (!Number.isSafeInteger(author.order) || (author.order as number) < 0)
        fail(`${at}.author.order`)
      return { prop, order: author.order as number }
    })
    unique(
      authoredStyles.map((author) => author.prop),
      `${at}.authors`,
    )
    unique(
      authoredStyles.map((author) => String(author.order)),
      `${at}.author order`,
    )
    const nativeHosts = ['Pressable', 'View', 'Text', 'TextInput']
    const webHosts = [
      'button',
      'div',
      'form',
      'label',
      'span',
      'textarea',
      'select',
      'table',
      'td',
      'section',
      'heading',
      'figure',
      'figcaption',
      'fieldset',
      'ol',
    ]
    const shapes = list(contract.shapes, 16, `${at}.shapes`).map((value): OwnerShape => {
      const shape = object(
        value,
        ['id', 'when', 'nativeHost', 'webHost', 'events'],
        `${at}.shape`,
        ['inputs'],
      )
      const id = identifier(shape.id, `${at}.shape.id`)
      const validNative =
        shape.nativeHost === null || nativeHosts.includes(shape.nativeHost as string)
      const validWeb = shape.webHost === null || webHosts.includes(shape.webHost as string)
      if (!validNative || !validWeb || (shape.nativeHost === null && shape.webHost === null))
        fail(`${at}.shape host`)
      if (shape.nativeHost === null && nativePreparedProp !== null)
        fail(`${at}.shape native host/carrier mismatch`)
      if ((shape.webHost !== null) !== (webClassProp !== null))
        fail(`${at}.shape web host/carrier mismatch`)
      if (!Array.isArray(shape.events) || shape.events.length > 4) fail(`${at}.shape events`)
      const events = shape.events as OwnerShape['events']
      if (
        !events.every((event) => ['pressed', 'hovered', 'focused', 'focusVisible'].includes(event))
      )
        fail(`${at}.shape event`)
      unique(events, `${at}.shape events`)
      const dualPlatform = shape.nativeHost !== null && shape.webHost !== null
      const nativeOnly = shape.nativeHost !== null && shape.webHost === null
      const webOnly = shape.nativeHost === null && shape.webHost !== null
      // Only verified host pairs (or explicit single-platform hosts) have application evidence.
      const interactiveViewEvents =
        shape.webHost === 'div' &&
        ((events.length === 3 &&
          ['hovered', 'focused', 'focusVisible'].every((event) =>
            events.includes(event as OwnerShape['events'][number]),
          )) ||
          (events.length === 2 &&
            ['focused', 'focusVisible'].every((event) =>
              events.includes(event as OwnerShape['events'][number]),
            )))
      const nativeOnlyInteractiveView =
        nativeOnly && shape.nativeHost === 'View' && events.length > 0
      const nativeOnlyPressOnly =
        nativeOnly &&
        shape.nativeHost === 'Pressable' &&
        events.length === 1 &&
        events[0] === 'pressed'
      if (dualPlatform) {
        if (
          shape.nativeHost === 'View' &&
          (![
            'div',
            'form',
            'table',
            'section',
            'heading',
            'span',
            'figure',
            'fieldset',
            'ol',
          ].includes(shape.webHost as string) ||
            (events.length !== 0 && !interactiveViewEvents))
        )
          fail(`${at}.decoration events/host`)
        if (
          shape.nativeHost === 'Text' &&
          (!['label', 'span', 'figcaption'].includes(shape.webHost as string) ||
            events.length !== 0)
        )
          fail(`${at}.text events/host`)
        if (
          shape.nativeHost === 'Pressable' &&
          !['button', 'select', 'td', 'div'].includes(shape.webHost as string)
        )
          fail(`${at}.control host`)
        if (
          shape.nativeHost === 'TextInput' &&
          (shape.webHost !== 'textarea' ||
            !events.every((event) => ['focused', 'focusVisible'].includes(event)))
        )
          fail(`${at}.input events/host`)
      } else if (nativeOnly) {
        if (shape.nativeHost === 'Text' && events.length !== 0) fail(`${at}.text events/host`)
        if (
          shape.nativeHost === 'TextInput' &&
          !events.every((event) => ['focused', 'focusVisible'].includes(event))
        )
          fail(`${at}.input events/host`)
      } else if (webOnly) {
        if (
          [
            'label',
            'span',
            'form',
            'table',
            'section',
            'heading',
            'figure',
            'figcaption',
            'fieldset',
            'ol',
          ].includes(shape.webHost as string) &&
          events.length !== 0
        )
          fail(`${at}.decoration events/host`)
        if (shape.webHost === 'div' && events.length !== 0 && !interactiveViewEvents)
          fail(`${at}.decoration events/host`)
        if (
          shape.webHost === 'textarea' &&
          !events.every((event) => ['focused', 'focusVisible'].includes(event))
        )
          fail(`${at}.input events/host`)
      }
      let inputs: OwnerShape['inputs']
      if (Object.hasOwn(shape, 'inputs')) {
        if (nativePreparedProp === null) fail(`${at}.shape inputs require native carrier`)
        const supplied = object(shape.inputs, ['facts', 'splitText'], `${at}.shape inputs`)
        if (
          !Array.isArray(supplied.facts) ||
          supplied.facts.length > 12 ||
          typeof supplied.splitText !== 'boolean'
        )
          fail(`${at}.shape inputs values`)
        const facts = supplied.facts as OwnerFact[]
        if (
          !facts.every((fact) =>
            [
              'disabled',
              'readOnly',
              'aria-selected',
              'aria-checked',
              'aria-disabled',
              'aria-invalid',
              'aria-required',
              'aria-expanded',
              'data-hozo-outside',
              'data-hozo-disabled',
              'data-hozo-range-start',
              'data-hozo-range-end',
              'data-hozo-in-range',
              'data-hozo-step',
              'data-hozo-step=increase',
              'data-hozo-step=decrease',
              'data-dragging',
              'data-collapsed',
              'data-hozo-state=open',
              'data-hozo-state=closed',
              'data-hozo-state=checked',
              'data-hozo-state=unchecked',
              'data-hozo-state=mixed',
              'data-code-mark',
              'data-code-mark=ins',
              'data-code-mark=del',
              'data-code-mark=mark',
            ].includes(fact),
          )
        )
          fail(`${at}.shape input fact`)
        unique(facts, `${at}.shape input facts`)
        // Stateful consumers require the complete existing host snapshot;
        // stateless split-text Views carry box+text resting styles only,
        // interactive div/View owners carry pointer/focus without a press
        // responder, and Native-only hosts declare their exact delivered events.
        const pressableReady =
          shape.nativeHost === 'Pressable' &&
          (['pressed', 'hovered', 'focused', 'focusVisible'].every((event) =>
            events.includes(event as OwnerShape['events'][number]),
          ) ||
            nativeOnlyPressOnly)
        const textInputReady =
          shape.nativeHost === 'TextInput' &&
          !supplied.splitText &&
          ['focused', 'focusVisible'].every((event) =>
            events.includes(event as OwnerShape['events'][number]),
          )
        const splitTextViewReady =
          shape.nativeHost === 'View' &&
          supplied.splitText &&
          facts.length === 0 &&
          events.length === 0
        const dataOnlyViewReady =
          shape.nativeHost === 'View' &&
          ['div', 'span'].includes(shape.webHost as string) &&
          events.length === 0 &&
          facts.length > 0 &&
          facts.every((fact) => fact.startsWith('data-'))
        const interactiveViewReady =
          shape.nativeHost === 'View' && (interactiveViewEvents || nativeOnlyInteractiveView)
        if (
          !pressableReady &&
          !textInputReady &&
          !splitTextViewReady &&
          !dataOnlyViewReady &&
          !interactiveViewReady
        )
          fail(`${at}.shape inputs need the full control snapshot`)
        inputs = { facts, splitText: supplied.splitText }
      }
      return {
        id,
        when: gate(shape.when),
        nativeHost: shape.nativeHost as OwnerShape['nativeHost'],
        webHost: shape.webHost as OwnerShape['webHost'],
        events,
        ...(inputs && { inputs }),
      }
    })
    unique(
      shapes.map((shape) => shape.id),
      `${at}.shapes`,
    )
    if (nativePartial) {
      const selected = shapes.find((shape) => shape.id === nativePartial?.shape)
      if (
        shapes.length !== 2 ||
        selected?.nativeHost !== 'Pressable' ||
        !selected.inputs ||
        selected.inputs.splitText ||
        selected.inputs.facts.length !== 0 ||
        !shapes.some((shape) => shape.nativeHost === 'View')
      )
        fail(`${at}.abi native partial requires one stateful box shape and one decorative fallback`)
    }
    return {
      owner: contract.owner,
      classProp: contract.classProp as string,
      ...(contract.state === true && { state: true }),
      audit: contract.audit as ShadowOwnerContract['audit'],
      bindings,
      abi: {
        nativePreparedProp,
        webClassProp,
        ...(nativePartial && { nativePartial }),
      },
      authoredStyles,
      shapes,
    }
  })
  unique(
    contracts.map((contract) => `${contract.owner}:${contract.classProp}`),
    'contracts',
  )
  return { schema: OWNER_SHADOW_VERSION, contracts }
}

export type OwnerShapeSelection =
  | { status: 'selected'; shape: OwnerShape }
  | { status: 'absent' }
  | { status: 'unresolved'; possible: string[] }
  | { status: 'ambiguous'; matching: string[] }
  | { status: 'invalid'; binding: string }

/** Shadow inspection only. It does not evaluate/capture caller expressions. */
export function selectOwnerShape(
  contract: ShadowOwnerContract,
  supplied: Readonly<Record<string, unknown>>,
): OwnerShapeSelection {
  const facts = new Map<string, boolean>()
  for (const binding of contract.bindings) {
    const descriptor = Object.getOwnPropertyDescriptor(supplied, binding)
    if (!descriptor) continue
    // The caller/owner captures expressions, not this shadow inspector.
    // Reject accessors without invoking them; snapshot each data value once.
    if (!('value' in descriptor) || typeof descriptor.value !== 'boolean')
      return { status: 'invalid', binding }
    facts.set(binding, descriptor.value)
  }
  function evaluate(gate: Gate): boolean | undefined {
    if ('eq' in gate) {
      const [binding, expected] = gate.eq
      return facts.has(binding) ? facts.get(binding) === expected : undefined
    }
    const values = ('all' in gate ? gate.all : gate.any).map(evaluate)
    if ('all' in gate)
      return values.includes(false) ? false : values.includes(undefined) ? undefined : true
    return values.includes(true) ? true : values.includes(undefined) ? undefined : false
  }
  const evaluated = contract.shapes.map((shape) => ({ shape, result: evaluate(shape.when) }))
  const matching = evaluated.filter(({ result }) => result === true).map(({ shape }) => shape)
  if (matching.length > 1)
    return { status: 'ambiguous', matching: matching.map((shape) => shape.id) }
  if (evaluated.some(({ result }) => result === undefined))
    return {
      status: 'unresolved',
      possible: evaluated.filter(({ result }) => result !== false).map(({ shape }) => shape.id),
    }
  return matching[0] ? { status: 'selected', shape: matching[0] } : { status: 'absent' }
}
