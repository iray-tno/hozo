// Opaque across the module boundary, but discoverable by the candidate scan.
export function look(active: boolean) {
  return active ? 'h-10 bg-white' : 'h-8 bg-black'
}
