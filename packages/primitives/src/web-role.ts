// React Native's role names that ARIA spells differently. The compiler has the
// same table (`RN_ROLE_RENAMES` in hozo_parser) for a role it can read.
const RENAMED: Record<string, string> = {
  adjustable: 'slider',
  header: 'heading',
  image: 'img',
  search: 'searchbox',
}

/** An `accessibilityRole` as the DOM's `role`. */
export function webRole(role?: string): string | undefined {
  return role && (RENAMED[role] ?? role)
}
