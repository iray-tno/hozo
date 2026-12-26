import { validRepo } from './github.ts'

export const defaults = { repo: 'iray-tno/hozo', owner: '', failed: false }
export type Preferences = typeof defaults

export function restore(raw: string | null): Preferences {
  if (!raw) return defaults
  try {
    const value = JSON.parse(raw)
    if (typeof value?.repo !== 'string' || !validRepo(value.repo)) return defaults
    return {
      repo: value.repo,
      owner: typeof value.owner === 'string' ? value.owner : '',
      failed: value.failed === true,
    }
  } catch {
    return defaults
  }
}
