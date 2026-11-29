// Textures and dashes, so a series is told apart by more than its colour
// (WCAG 1.4.1). With the theme's `texture` on, each filled series after the
// first is overlaid with its own pattern and each line after the first is
// dashed, by series in a fixed order, so a reader who cannot tell two
// colours apart, or who has the chart in black and white, can still match
// a key's swatch to its bars. The first series stays plain, so a chart of
// one series looks as it did. Off by default: a pattern is noise to anyone
// who sees the colours, and the table already serves a screen reader.

/** A tile's side: small enough to show in a key's swatch, large enough not to shimmer. */
export const TEXTURE_SIZE = 8

export interface Texture {
  /** What is drawn over the fill colour, in a tile `TEXTURE_SIZE` square. */
  d: string
  /** Lines are stroked; dots are filled. */
  mode: 'stroke' | 'fill'
}

// Each diagonal runs off the tile's corners, so neighbouring tiles join
// into unbroken lines rather than dashes.
const UP = 'M-2,2L2,-2M0,8L8,0M6,10L10,6'
const DOWN = 'M-2,6L2,10M0,0L8,8M6,-2L10,2'
const ACROSS = 'M0,4L8,4'
const DOWNWARD = 'M4,0L4,8'

/**
 * The textures in the order series take them; the first is none. The two
 * diagonals come first, as they read best at a key's size, then the
 * coarser and finer ones.
 */
export const TEXTURES: readonly (Texture | undefined)[] = [
  undefined,
  { d: UP, mode: 'stroke' },
  { d: DOWN, mode: 'stroke' },
  { d: 'M2.5,4a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0', mode: 'fill' },
  { d: UP + DOWN, mode: 'stroke' },
  { d: ACROSS, mode: 'stroke' },
  { d: DOWNWARD, mode: 'stroke' },
  { d: ACROSS + DOWNWARD, mode: 'stroke' },
]

/** The texture for the series (or slice, or group) at `index`. */
export function textureOf(index: number): Texture | undefined {
  return TEXTURES[index % TEXTURES.length]
}

/**
 * How strongly a texture's marks show over the fill. They are black or
 * white, whichever reads against the colour (`labelInk`), at this opacity.
 */
export const TEXTURE_OPACITY = 0.55

/**
 * Dashes in multiples of the line's width, so they keep their look at any
 * weight; with round caps a dash of almost nothing is a dot. The first is
 * solid.
 */
const DASHES: readonly (readonly number[] | undefined)[] = [
  undefined,
  [4, 3],
  [0.01, 2.5],
  [4, 2.5, 0.01, 2.5],
  [8, 3],
  [4, 2.5, 0.01, 2.5, 0.01, 2.5],
]

/** The `strokeDasharray` for the line at `index`, or undefined for a solid one. */
export function dashOf(index: number, width: number): string | undefined {
  const dash = DASHES[index % DASHES.length]
  return dash?.map((part) => Math.round(part * width * 100) / 100).join(' ')
}
