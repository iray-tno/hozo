export const rows = 300
export const modes = ['hand', 'joined', 'compiled']
export const rounds = 60

// Use all six permutations so position and immediate predecessor are balanced.
export function order(round) {
  const direction = round % 2 ? -1 : 1
  return modes.map((_, i) => modes[(round + direction * i + modes.length) % modes.length])
}
