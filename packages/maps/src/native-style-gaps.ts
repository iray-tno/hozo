import { nativeStyleSupport } from './native-style-support.gen.js'
import type { NativeGapReason, NativeStyleSupport } from './native-style-support-types.js'

/** One thing in a layer that Web draws and the pinned MapLibre Native does not. */
export type NativeStyleGap = {
  /** `fill.paint.fill-layer-opacity`, or `expression:feature-state`. */
  readonly key: string
  /** `basic`: not drawn at all. `data-driven`: not drawn from feature data. */
  readonly kind: 'basic' | 'data-driven' | 'expression'
  readonly reason: NativeGapReason
}

/** The parts of a style layer the check reads. */
export type StyleLayerLike = {
  readonly type: string
  readonly paint?: Readonly<Record<string, unknown>>
  readonly layout?: Readonly<Record<string, unknown>>
  readonly filter?: unknown
}

// Operators that read the feature, which is what the spec's
// "data-driven styling" column is about. Zoom alone is not data.
const FEATURE_OPERATORS = new Set([
  'get',
  'has',
  '!has',
  'properties',
  'feature-state',
  'geometry-type',
  'id',
  'accumulated',
])

function operatorsIn(value: unknown, into: Set<string>): Set<string> {
  if (Array.isArray(value)) {
    if (typeof value[0] === 'string') into.add(value[0])
    for (const item of value) operatorsIn(item, into)
  } else if (value !== null && typeof value === 'object') {
    // Legacy property functions (`{ property, stops }`) read feature data too.
    if ('property' in value) into.add('get')
    for (const item of Object.values(value)) operatorsIn(item, into)
  }
  return into
}

/**
 * Lists what in `layer` the pinned MapLibre Native does not draw.
 *
 * Read from the style spec's own `sdk-support` table at the versions in
 * `support` (the generated table by default), so it says nothing about a
 * feature the table does not record.
 */
export function findNativeStyleGaps(
  layer: StyleLayerLike,
  support: NativeStyleSupport = nativeStyleSupport,
): NativeStyleGap[] {
  const gaps: NativeStyleGap[] = []
  const operators = new Set<string>()
  for (const group of ['paint', 'layout'] as const) {
    for (const [name, value] of Object.entries(layer[group] ?? {})) {
      if (value === undefined) continue
      const key = `${layer.type}.${group}.${name}`
      const gap = support.properties[key]
      const used = operatorsIn(value, new Set())
      for (const op of used) operators.add(op)
      if (gap?.basic) {
        gaps.push({ key, kind: 'basic', reason: gap.basic })
      } else if (gap?.dataDriven && [...used].some((op) => FEATURE_OPERATORS.has(op))) {
        gaps.push({ key, kind: 'data-driven', reason: gap.dataDriven })
      }
    }
  }
  operatorsIn(layer.filter, operators)
  for (const op of [...operators].sort()) {
    const reason = support.expressions[op]
    if (reason) gaps.push({ key: `expression:${op}`, kind: 'expression', reason })
  }
  return gaps
}

/** One line per gap, for a development warning. */
export function describeNativeStyleGap(
  layerId: string,
  gap: NativeStyleGap,
  support: NativeStyleSupport = nativeStyleSupport,
): string {
  const platforms = (['android', 'ios'] as const)
    .filter((platform) => platform in gap.reason)
    .map((platform) => {
      const tracking = gap.reason[platform]
      const engine = `MapLibre Native ${platform === 'android' ? 'Android' : 'iOS'} ${support[platform]}`
      return tracking ? `${engine} (${tracking})` : engine
    })
    .join(' and ')
  const what =
    gap.kind === 'expression'
      ? `the \`${gap.key.slice('expression:'.length)}\` expression`
      : gap.kind === 'data-driven'
        ? `\`${gap.key.split('.').at(-1)}\` with a value read from feature data`
        : `\`${gap.key.split('.').at(-1)}\``
  return `Layer "${layerId}": ${what} draws on Web but not on ${platforms}, so the Native map ignores it.`
}

export type {
  NativeGapReason,
  NativePropertyGap,
  NativeStyleSupport,
} from './native-style-support-types.js'
export { nativeStyleSupport }
