// The shape of the joint. Lengths are in widths of the timber, which is square:
// x runs along it, y is up and z is across. The proportions are those of a drawing
// of a tested joint, 300 mm long in a timber 120 mm wide; the README says which.

export type Point = readonly [x: number, y: number, z: number]

/** One flat face of a solid, its corners anticlockwise seen from outside. */
export interface Face {
  points: readonly Point[]
  /** Whether it was cut for the joint, and disappears when that closes. */
  cut: boolean
}

/** Between the two places where a timber's end meets the other one's body. */
export const LENGTH = 2.5
/** How far the stub on each end goes into the other timber. */
export const STUB = 0.125
/** The stub is a T: how thick its bar is, and how wide its stem. */
const TEE = { bar: 0.125, stem: 0.2 }
/** The hole for the key: along the timbers and, from one to the other, up. */
export const HOLE = 0.25
export const STEP = 0.25
/** The long faces fall by this much, so that pushing the timbers together wedges them. */
const SLOPE = 0.1
/** From the joint at one end of a timber to the joint at the other. */
export const PITCH = 7

/** The key is cut a little narrower towards its point. */
export const TAPER = 0.04
const KEY = { front: 0.64, back: -0.66 }

const HALF = 0.5
const END = LENGTH / 2
const lower = (x: number) => -STEP / 2 - SLOPE * x
const upper = (x: number) => STEP / 2 - SLOPE * x
const BAR = lower(-END - STUB) + TEE.bar

/** The right end of a timber seen from the side, from its underside to its top. */
const PROFILE = [
  [END, -HALF],
  [END, -BAR],
  [END + STUB, -BAR],
  [END + STUB, upper(END + STUB)],
  [HOLE / 2, upper(HOLE / 2)],
  [HOLE / 2, lower(HOLE / 2)],
  [-END - STUB, lower(-END - STUB)],
  [-END - STUB, BAR],
  [-END, BAR],
  [-END, HALF],
] as const

/** A point of the seam as it shows on the side of the beam, from one end of it to the other. */
export function seamAt(amount: number): [x: number, y: number] {
  const x = (amount * 2 - 1) * (END + STUB)
  return [x, x < 0 ? lower(x) : upper(x)]
}

/** Half a turn about the middle of the timber, which takes one end to the other. */
const turned = ([x, y, z]: Point): Point => [-PITCH - x, -y, z]

/** What the outline from one corner to the next sweeps out across the timber. */
function wall(from: number, z0: number, z1: number): Face {
  const [ax, ay] = PROFILE[from]
  const [bx, by] = PROFILE[from + 1]
  return {
    points: [
      [ax, ay, z0],
      [bx, by, z0],
      [bx, by, z1],
      [ax, ay, z1],
    ],
    cut: true,
  }
}

function endFaces(): Face[] {
  const stem = TEE.stem / 2
  const tip = END + STUB
  const faces = [wall(3, -HALF, HALF), wall(4, -HALF, HALF), wall(5, -HALF, HALF)]
  // Beside the stem: the shoulders, and the bar's overhang.
  for (const from of [0, 1, 7, 8]) faces.push(wall(from, -HALF, -stem), wall(from, stem, HALF))
  // The end of the T, and the bottom of the slot for the other one.
  faces.push(
    {
      points: [
        [tip, -BAR, -HALF],
        [tip, upper(tip), -HALF],
        [tip, upper(tip), HALF],
        [tip, -BAR, HALF],
        [tip, -BAR, stem],
        [tip, -HALF, stem],
        [tip, -HALF, -stem],
        [tip, -BAR, -stem],
      ],
      cut: true,
    },
    {
      points: [
        [-tip, lower(-tip), -HALF],
        [-tip, BAR, -HALF],
        [-tip, BAR, -stem],
        [-tip, HALF, -stem],
        [-tip, HALF, stem],
        [-tip, BAR, stem],
        [-tip, BAR, HALF],
        [-tip, lower(-tip), HALF],
      ],
      cut: true,
    },
  )
  // The two sides of the stem, and of the slot, which face the other way.
  for (const [x0, x1, y0, y1, side] of [
    [END, tip, -HALF, -BAR, 1],
    [-tip, -END, BAR, HALF, -1],
  ] as const) {
    for (const z of [stem, -stem]) {
      const points: Point[] = [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
      ]
      faces.push({ points: z * side > 0 ? points : points.reverse(), cut: true })
    }
  }
  return faces
}

/** A timber with the same joint at both ends. Its right one is around the origin. */
export function timberFaces(): Face[] {
  const stem = TEE.stem / 2
  const start = -PITCH + END
  const underside: Face = {
    points: [
      [start, -HALF, -HALF],
      [END, -HALF, -HALF],
      [END, -HALF, -stem],
      [END + STUB, -HALF, -stem],
      [END + STUB, -HALF, stem],
      [END, -HALF, stem],
      [END, -HALF, HALF],
      [start, -HALF, HALF],
      [start, -HALF, stem],
      [start + STUB, -HALF, stem],
      [start + STUB, -HALF, -stem],
      [start, -HALF, -stem],
    ],
    cut: false,
  }
  const half = [underside, ...endFaces()]
  const outline = PROFILE.map(([x, y]): Point => [x, y, HALF])
  const side = [...outline, ...outline.map(turned)]
  return [
    ...half,
    ...half.map(({ points, cut }) => ({ points: points.map(turned), cut })),
    { points: side, cut: false },
    { points: side.map(([x, y]): Point => [x, y, -HALF]).reverse(), cut: false },
  ]
}

/** The key, where it ends up. It bears on one timber and is tapered towards the other. */
export function keyFaces(): Face[] {
  const slack = 0.004
  const right = HOLE / 2
  const section = (z: number): Point[] => {
    const left = -right + TAPER * (HALF - z)
    return [
      [left, lower(left) + slack, z],
      [right, lower(right) + slack, z],
      [right, upper(right) - slack, z],
      [left, upper(left) - slack, z],
    ]
  }
  const front = section(KEY.front)
  const back = section(KEY.back)
  return [
    front,
    [...back].reverse(),
    ...front.map((_, i) => {
      const j = (i + 1) % 4
      return [back[i], back[j], front[j], front[i]]
    }),
  ].map((points) => ({ points, cut: false }))
}
