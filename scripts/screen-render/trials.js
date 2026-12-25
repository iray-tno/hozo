export const rows = 300
export const modes = ['hand', 'compiled', 'dynamic']
export const rounds = 18

// Use all six permutations so position and immediate predecessor are balanced.
export function order(round) {
  const direction = round % 2 ? -1 : 1
  return modes.map((_, i) => modes[(round + direction * i + modes.length) % modes.length])
}
