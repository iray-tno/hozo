import type { TexturedVertex } from './project-clipping.ts'

export const DEFAULT_TEXTURE_SUBDIVISION_BUDGET = 2048
export const MAX_SUBDIVIDED_TRIANGLES_PER_TRIANGLE = 64
export const MAX_TEXTURE_SUBDIVISION_DEPTH = 3
export const TEXTURE_EDGE_ERROR_THRESHOLD_PX = 2

export interface SubdividedTexturedTriangle {
  coordinates: { x: number; y: number }[]
  extraTriangles: number
  indices: number[]
  vertices: { x: number; y: number }[]
}

export interface TextureSubdivisionOptions {
  /** Maximum extra triangles allowed across the remaining scene budget. */
  budget: number
  /** Screen-space midpoint displacement threshold in logical viewport pixels. */
  errorThresholdPx?: number
  /** Maximum recursive subdivision depth per clipped source triangle. */
  maxDepth?: number
  /** Hard cap on emitted sub-triangles for a single clipped source triangle. */
  maxTrianglesPerTriangle?: number
}

interface ClipVertex {
  cx: number
  cy: number
  cz: number
  cw: number
  sx: number
  sy: number
  u: number
  v: number
}

function makeClipVertex(
  source: TexturedVertex,
  halfWidth: number,
  halfHeight: number,
): ClipVertex | undefined {
  const { x: cx, y: cy, z: cz, w: cw } = source.position
  if (!(cw > 0)) return undefined
  const invW = 1 / cw
  const sx = (cx * invW + 1) * halfWidth
  const sy = (1 - cy * invW) * halfHeight
  if (!Number.isFinite(sx) || !Number.isFinite(sy)) return undefined
  return { cx, cy, cz, cw, sx, sy, u: source.texture.x, v: source.texture.y }
}

/**
 * Exact squared screen-space displacement (in logical viewport pixels^2)
 * between the perspective-correct clip-space midpoint and the screen-space
 * affine midpoint of edge (a, b):
 *
 *   P_persp - P_affine = ((w_a - w_b) / (2 * (w_a + w_b))) * (P_a - P_b)
 *
 * Symmetric in (a, b) so two triangles sharing a geometric edge always make
 * identical split decisions on that edge. Zero for constant-depth edges.
 */
export function perspectiveEdgeErrorSq(a: ClipVertex, b: ClipVertex): number {
  const wSum = a.cw + b.cw
  if (!(wSum > 0)) return 0
  const wDiff = Math.abs(a.cw - b.cw)
  if (wDiff === 0) return 0
  const ratio = wDiff / (2 * wSum)
  const dx = a.sx - b.sx
  const dy = a.sy - b.sy
  return ratio * ratio * (dx * dx + dy * dy)
}

function clipMidpoint(
  a: ClipVertex,
  b: ClipVertex,
  halfWidth: number,
  halfHeight: number,
): ClipVertex {
  // Addition is commutative in IEEE 754, so midpoint(a, b) === midpoint(b, a)
  // bit-for-bit across shared edges.
  const cx = 0.5 * (a.cx + b.cx)
  const cy = 0.5 * (a.cy + b.cy)
  const cz = 0.5 * (a.cz + b.cz)
  const cw = 0.5 * (a.cw + b.cw)
  const invW = 1 / cw
  return {
    cx,
    cy,
    cz,
    cw,
    sx: (cx * invW + 1) * halfWidth,
    sy: (1 - cy * invW) * halfHeight,
    u: 0.5 * (a.u + b.u),
    v: 0.5 * (a.v + b.v),
  }
}

function screenDistSq(a: ClipVertex, b: ClipVertex): number {
  const dx = a.sx - b.sx
  const dy = a.sy - b.sy
  return dx * dx + dy * dy
}

/**
 * Adaptively subdivides a single frustum-clipped textured triangle in clip
 * space using conforming edge-flag refinement (1->2, 1->3, or 1->4 per level).
 *
 * Returns `undefined` without allocating output meshes when the triangle needs
 * no refinement (constant depth, constant UVs, sub-threshold error, or zero
 * remaining budget), preserving the cheap single-triangle affine path.
 */
export function subdivideTexturedTriangle(
  triangle: readonly [TexturedVertex, TexturedVertex, TexturedVertex],
  width: number,
  height: number,
  options: TextureSubdivisionOptions,
): SubdividedTexturedTriangle | undefined {
  const remainingBudget = Math.max(0, Math.floor(options.budget))
  if (remainingBudget <= 0) return undefined

  const maxDepth = Math.max(0, Math.floor(options.maxDepth ?? MAX_TEXTURE_SUBDIVISION_DEPTH))
  const maxTriangles = Math.max(
    1,
    Math.floor(options.maxTrianglesPerTriangle ?? MAX_SUBDIVIDED_TRIANGLES_PER_TRIANGLE),
  )
  if (maxDepth === 0 || maxTriangles <= 1) return undefined

  const [rawA, rawB, rawC] = triangle
  // Constant UVs map to a single texel everywhere; affine is already exact.
  if (
    rawA.texture.x === rawB.texture.x &&
    rawB.texture.x === rawC.texture.x &&
    rawA.texture.y === rawB.texture.y &&
    rawB.texture.y === rawC.texture.y
  ) {
    return undefined
  }

  const halfWidth = width * 0.5
  const halfHeight = height * 0.5
  const v0 = makeClipVertex(rawA, halfWidth, halfHeight)
  const v1 = makeClipVertex(rawB, halfWidth, halfHeight)
  const v2 = makeClipVertex(rawC, halfWidth, halfHeight)
  if (!v0 || !v1 || !v2) return undefined

  const threshold = options.errorThresholdPx ?? TEXTURE_EDGE_ERROR_THRESHOLD_PX
  const thresholdSq = threshold * threshold
  const split01 = perspectiveEdgeErrorSq(v0, v1) > thresholdSq
  const split12 = perspectiveEdgeErrorSq(v1, v2) > thresholdSq
  const split20 = perspectiveEdgeErrorSq(v2, v0) > thresholdSq
  if (!split01 && !split12 && !split20) return undefined

  const vertices: ClipVertex[] = [v0, v1, v2]
  let indices: number[] = [0, 1, 2]
  const allowedTotal = Math.min(maxTriangles, 1 + remainingBudget)

  for (let depth = 0; depth < maxDepth; depth += 1) {
    const triCount = indices.length / 3
    const flags = new Uint8Array(triCount)
    let nextTriCount = 0
    let anySplit = false

    for (let t = 0; t < triCount; t += 1) {
      const i0 = indices[t * 3]!
      const i1 = indices[t * 3 + 1]!
      const i2 = indices[t * 3 + 2]!
      const a = vertices[i0]!
      const b = vertices[i1]!
      const c = vertices[i2]!
      const f01 = perspectiveEdgeErrorSq(a, b) > thresholdSq ? 1 : 0
      const f12 = perspectiveEdgeErrorSq(b, c) > thresholdSq ? 2 : 0
      const f20 = perspectiveEdgeErrorSq(c, a) > thresholdSq ? 4 : 0
      const mask = f01 | f12 | f20
      flags[t] = mask
      if (mask !== 0) anySplit = true
      const splitEdges = (f01 ? 1 : 0) + (f12 ? 1 : 0) + (f20 ? 1 : 0)
      nextTriCount += 1 + splitEdges
    }

    if (!anySplit || nextTriCount > allowedTotal) break

    const edgeMidpoints = new Map<number, number>()
    const stride = vertices.length + 1
    const midpointIndex = (p: number, q: number): number => {
      const lo = p < q ? p : q
      const hi = p < q ? q : p
      const key = lo * stride + hi
      const existing = edgeMidpoints.get(key)
      if (existing !== undefined) return existing
      const created = vertices.length
      vertices.push(clipMidpoint(vertices[lo]!, vertices[hi]!, halfWidth, halfHeight))
      edgeMidpoints.set(key, created)
      return created
    }

    const nextIndices: number[] = []
    for (let t = 0; t < triCount; t += 1) {
      const mask = flags[t]!
      const i0 = indices[t * 3]!
      const i1 = indices[t * 3 + 1]!
      const i2 = indices[t * 3 + 2]!

      if (mask === 0) {
        nextIndices.push(i0, i1, i2)
        continue
      }
      if (mask === 7) {
        const m01 = midpointIndex(i0, i1)
        const m12 = midpointIndex(i1, i2)
        const m20 = midpointIndex(i2, i0)
        nextIndices.push(i0, m01, m20, m01, i1, m12, m20, m12, i2, m01, m12, m20)
        continue
      }
      // 1-edge splits (masks 1, 2, 4): rotate so split edge is (a, b).
      if (mask === 1 || mask === 2 || mask === 4) {
        const a = mask === 1 ? i0 : mask === 2 ? i1 : i2
        const b = mask === 1 ? i1 : mask === 2 ? i2 : i0
        const c = mask === 1 ? i2 : mask === 2 ? i0 : i1
        const mab = midpointIndex(a, b)
        nextIndices.push(a, mab, c, mab, b, c)
        continue
      }
      // 2-edge splits (masks 3, 5, 6): rotate so split edges are (a, b) and (b, c),
      // leaving unsplit edge (c, a).
      // mask 3 (01+12): a=i0, b=i1, c=i2
      // mask 6 (12+20): a=i1, b=i2, c=i0
      // mask 5 (20+01): a=i2, b=i0, c=i1
      const a = mask === 3 ? i0 : mask === 6 ? i1 : i2
      const b = mask === 3 ? i1 : mask === 6 ? i2 : i0
      const c = mask === 3 ? i2 : mask === 6 ? i0 : i1
      const mab = midpointIndex(a, b)
      const mbc = midpointIndex(b, c)
      nextIndices.push(mab, b, mbc)
      // Split the remaining quad (a, mab, mbc, c) along its shorter screen diagonal.
      if (
        screenDistSq(vertices[a]!, vertices[mbc]!) <= screenDistSq(vertices[c]!, vertices[mab]!)
      ) {
        nextIndices.push(a, mab, mbc, a, mbc, c)
      } else {
        nextIndices.push(a, mab, c, mab, mbc, c)
      }
    }
    indices = nextIndices
  }

  const emittedTriangles = indices.length / 3
  if (emittedTriangles <= 1) return undefined

  return {
    vertices: vertices.map(({ sx, sy }) => ({ x: sx, y: sy })),
    coordinates: vertices.map(({ u, v }) => ({ x: u, y: v })),
    indices,
    extraTriangles: emittedTriangles - 1,
  }
}
