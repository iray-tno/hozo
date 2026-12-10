/**
 * The slide a requested index lands on: within the slides, and 0 when there
 * are none. Shared by both halves so a controlled index out of range shows
 * the same slide on each.
 */
export function carouselIndex(requested: number, count: number): number {
  if (count <= 0 || !Number.isFinite(requested)) return 0
  return Math.min(Math.max(0, Math.trunc(requested)), count - 1)
}
