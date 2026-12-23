/**
 * Refuses regular expressions outside A2UI's dialect, and those that can take
 * exponential or quadratic time. An agent writes the pattern and the user's
 * typing runs it, so a slow one would freeze the app.
 */
const MAX_PATTERN_LENGTH = 256
const MAX_CODE_POINT = 0x10ffff

type Range = readonly [number, number]
type CharSet = readonly Range[]

interface Item {
  /** What it matches, when that is a single character. */
  readonly chars?: CharSet
  readonly first: CharSet
  readonly nullable: boolean
  readonly min: number
  readonly max: number
  /** An unbounded quantifier on it or inside it. */
  readonly unbounded: boolean
  readonly branches?: readonly (readonly Item[])[]
}

const DIGIT: CharSet = [[48, 57]]
const WORD: CharSet = [
  [48, 57],
  [65, 90],
  [95, 95],
  [97, 122],
]
const SPACE: CharSet = [
  [9, 13],
  [32, 32],
  [0xa0, 0xa0],
  [0x1680, 0x1680],
  [0x2000, 0x200a],
  [0x2028, 0x2029],
  [0x202f, 0x202f],
  [0x205f, 0x205f],
  [0x3000, 0x3000],
  [0xfeff, 0xfeff],
]
const NEWLINE: CharSet = [
  [10, 10],
  [13, 13],
  [0x2028, 0x2029],
]
const CLASSES: Readonly<Record<string, CharSet>> = { d: DIGIT, w: WORD, s: SPACE }
const CONTROLS: Readonly<Record<string, number>> = { t: 9, n: 10, v: 11, f: 12, r: 13, 0: 0 }

function complement(set: CharSet): CharSet {
  const result: Range[] = []
  let from = 0
  for (const [low, high] of [...set].sort((a, b) => a[0] - b[0])) {
    if (low > from) result.push([from, low - 1])
    from = Math.max(from, high + 1)
  }
  if (from <= MAX_CODE_POINT) result.push([from, MAX_CODE_POINT])
  return result
}

const overlaps = (a: CharSet, b: CharSet) =>
  a.some(([low, high]) => b.some(([other, top]) => low <= top && other <= high))

/** Reads a pattern `new RegExp` has already accepted, so it reports no syntax errors. */
class PatternReader {
  index = 0
  readonly chars: readonly string[]

  constructor(chars: readonly string[]) {
    this.chars = chars
  }

  escape(): CharSet | 'assertion' {
    const char = this.chars[this.index++] ?? ''
    if (char === 'b' || char === 'B') return 'assertion'
    const known = CLASSES[char.toLowerCase()]
    if (known) return char === char.toLowerCase() ? known : complement(known)
    let code = CONTROLS[char] ?? char.codePointAt(0) ?? 0
    if (char === 'x') {
      code = this.hex(2)
    } else if (char === 'u') {
      if (this.chars[this.index] === '{') {
        const end = this.chars.indexOf('}', this.index)
        code = Number.parseInt(this.chars.slice(this.index + 1, end).join(''), 16)
        this.index = end + 1
      } else {
        code = this.hex(4)
      }
    }
    return [[code, code]]
  }

  hex(length: number): number {
    const digits = this.chars.slice(this.index, this.index + length).join('')
    this.index += length
    return Number.parseInt(digits, 16)
  }

  characterClass(): CharSet {
    const negated = this.chars[this.index] === '^'
    if (negated) this.index++
    const set: Range[] = []
    const member = (): CharSet => {
      const char = this.chars[this.index++] ?? ''
      if (char !== '\\') return [[char.codePointAt(0) ?? 0, char.codePointAt(0) ?? 0]]
      if (this.chars[this.index] === 'b') {
        this.index++
        return [[8, 8]]
      }
      const escaped = this.escape()
      return escaped === 'assertion' ? [] : escaped
    }
    while (this.index < this.chars.length && this.chars[this.index] !== ']') {
      const low = member()
      if (this.chars[this.index] === '-' && this.chars[this.index + 1] !== ']') {
        this.index++
        const high = member()
        set.push([low[0]?.[0] ?? 0, high[0]?.[0] ?? MAX_CODE_POINT])
      } else {
        set.push(...low)
      }
    }
    this.index++
    return negated ? complement(set) : set
  }

  alternatives(): Item[][] {
    const branches: Item[][] = [[]]
    while (this.index < this.chars.length && this.chars[this.index] !== ')') {
      if (this.chars[this.index] === '|') {
        this.index++
        branches.push([])
        continue
      }
      const item = this.quantified(this.atom())
      if (item) branches.at(-1)?.push(item)
    }
    for (const branch of branches) checkNeighbours(branch)
    return branches
  }

  atom(): Item | undefined {
    const char = this.chars[this.index++] ?? ''
    if (char === '^' || char === '$') return undefined
    if (char === '(') return this.group()
    let chars: CharSet
    if (char === '.') chars = complement(NEWLINE)
    else if (char === '[') chars = this.characterClass()
    else if (char === '\\') {
      const escaped = this.escape()
      if (escaped === 'assertion') return undefined
      chars = escaped
    } else chars = [[char.codePointAt(0) ?? 0, char.codePointAt(0) ?? 0]]
    return { chars, first: chars, nullable: false, min: 1, max: 1, unbounded: false }
  }

  group(): Item | undefined {
    const marker = this.chars[this.index] === '?' ? this.chars[this.index + 1] : undefined
    if (marker) this.index += 2
    const branches = this.alternatives()
    this.index++
    if (marker === '=' || marker === '!') return undefined
    const only = branches.length === 1 && branches[0]?.length === 1 ? branches[0][0] : undefined
    return {
      ...(only?.chars ? { chars: only.chars } : {}),
      first: branches.flatMap(firstOf),
      nullable: branches.some((branch) => branch.every((item) => item.nullable)),
      min: only?.min ?? 1,
      max: only?.max ?? 1,
      unbounded: branches.some((branch) => branch.some((item) => item.unbounded)),
      branches,
    }
  }

  quantified(item: Item | undefined): Item | undefined {
    const rest = this.chars.slice(this.index, this.index + 24).join('')
    const match = /^(?:[*+?]|\{(\d+)(,?)(\d*)\})\??/.exec(rest)
    if (!match) return item
    this.index += match[0].length
    const kind = match[0][0]
    const min = kind === '+' ? 1 : kind === '{' ? Number(match[1]) : 0
    const max =
      kind === '?'
        ? 1
        : kind === '{'
          ? match[2]
            ? match[3]
              ? Number(match[3])
              : Number.POSITIVE_INFINITY
            : min
          : Number.POSITIVE_INFINITY
    if (!item) return undefined
    if (max > 1 && item.unbounded) throw new Error('NESTED_QUANTIFIER')
    if (max === Number.POSITIVE_INFINITY && item.branches) checkBranches(item.branches)
    return {
      ...item,
      nullable: item.nullable || min === 0,
      min: Math.min(min, item.min),
      max: Math.max(max, item.max),
      unbounded: item.unbounded || max === Number.POSITIVE_INFINITY,
    }
  }
}

function firstOf(branch: readonly Item[]): CharSet {
  const first: Range[] = []
  for (const item of branch) {
    first.push(...item.first)
    if (!item.nullable) break
  }
  return first
}

/** `(a|ab)*` can split the same text in many ways. A group around it changes nothing. */
function checkBranches(branches: readonly (readonly Item[])[]): void {
  const only = branches.length === 1 && branches[0]?.length === 1 ? branches[0][0] : undefined
  if (only?.branches) checkBranches(only.branches)
  const firsts = branches.map(firstOf)
  for (const [index, first] of firsts.entries())
    if (firsts.slice(index + 1).some((other) => overlaps(first, other)))
      throw new Error('OVERLAPPING_ALTERNATION')
}

/** `\d+\d+` can too, as can the same with only optional items between. */
function checkNeighbours(branch: readonly Item[]): void {
  let open: CharSet[] = []
  for (const item of branch) {
    const repeats = item.chars && item.unbounded ? item.chars : undefined
    if (repeats && open.some((set) => overlaps(set, repeats))) throw new Error('ADJACENT_OVERLAP')
    if (!item.nullable) open = []
    if (repeats) open.push(repeats)
  }
}

/** Why a pattern is refused, or `undefined` when it may run. */
export function regexProblem(pattern: string): string | undefined {
  const chars = [...pattern]
  if (chars.length > MAX_PATTERN_LENGTH) return 'PATTERN_TOO_LONG'
  let inClass = false
  for (let index = 0; index < chars.length; index++) {
    const char = chars[index]
    const next = chars[index + 1] ?? ''
    if (char === '\\') {
      if (/[1-9kpPc]/.test(next) || (next === '0' && /\d/.test(chars[index + 2] ?? '')))
        return 'UNSUPPORTED_SYNTAX'
      index++
    } else if (inClass) inClass = char !== ']'
    else if (char === '[') inClass = true
    else if (char === '(' && next === '?' && !/[:=!]/.test(chars[index + 2] ?? ''))
      return 'UNSUPPORTED_SYNTAX'
  }
  try {
    new RegExp(pattern, 'u')
  } catch {
    return 'INVALID_PATTERN'
  }
  try {
    new PatternReader(chars).alternatives()
  } catch (error) {
    return error instanceof Error ? error.message : 'INVALID_PATTERN'
  }
  return undefined
}
