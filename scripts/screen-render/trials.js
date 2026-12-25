export const rows = 300
export const modes = ['hand', 'compiled', 'direct', 'hoisted', 'explicit', 'joined']
export const rounds = 60

// Balanced Latin square: all six positions and each ordered adjacent pair.
export function order(round) {
  return [0,1,5,2,4,3].map(i => modes[(round+i)%6])
}
