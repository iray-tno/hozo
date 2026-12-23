/**
 * Which agent-supplied URLs may be loaded or opened: the baseline of A2UI's URL
 * security policy. A URL is accepted as written or refused, never repaired,
 * because URL parsers drop the very characters that would hide its target.
 */
export type UrlContext = 'media' | 'navigation'

// Whitespace, control and format characters, and the backslash browsers read as a slash.
const UNSAFE =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it looks for
  /[\s\\\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0605\u061c\u06dd\u070f\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/
const DATA_MEDIA = /^data:((?:image|audio|video)\/[a-z0-9!$&^_.+-]+)(?:;[^,;#]*)*,/i

function isIpv4(host: string): boolean {
  const parts = host.split('.')
  return (
    parts.length === 4 && parts.every((part) => /^(?:0|[1-9]\d{0,2})$/.test(part) && +part <= 255)
  )
}

function isIpv6(host: string): boolean {
  const halves = host.split('::')
  if (halves.length > 2) return false
  let count = 0
  for (const [index, half] of halves.entries()) {
    if (half === '') continue
    const groups = half.split(':')
    for (const [position, group] of groups.entries()) {
      const last = index === halves.length - 1 && position === groups.length - 1
      if (last && group.includes('.')) {
        if (!isIpv4(group)) return false
        count += 2
      } else if (/^[0-9a-f]{1,4}$/i.test(group)) count++
      else return false
    }
  }
  return halves.length === 2 ? count < 8 : count === 8
}

function isAllowedAuthority(authority: string): boolean {
  const match = /^(\[[^\]]*\]|[^:]*)(?::(.*))?$/.exec(authority)
  const host = match?.[1]
  const port = match?.[2]
  if (!host) return false
  if (port !== undefined && !(/^(?:0|[1-9]\d{0,4})$/.test(port) && Number(port) <= 65535))
    return false
  if (host.startsWith('[')) return isIpv6(host.slice(1, -1))
  // Letters, digits and a few signs only, so no userinfo, percent-escape or
  // look-alike letter can hide which host this is.
  const labels = (host.endsWith('.') ? host.slice(0, -1) : host).split('.')
  if (!labels.every((label) => /^[a-z0-9_-]+$/i.test(label))) return false
  // Browsers read `127.1` and `0x7f.1` as addresses.
  return /^(?:\d+|0x[0-9a-f]*)$/i.test(labels.at(-1) ?? '') ? isIpv4(labels.join('.')) : true
}

export function isAllowedUrl(url: string, context: UrlContext): boolean {
  if (url === '' || UNSAFE.test(url)) return false
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase()
  switch (scheme) {
    case undefined:
      return context === 'media' && !url.startsWith('//')
    case 'http':
    case 'https': {
      const authority = /^https?:\/\/([^/?#]+)/i.exec(url)?.[1]
      return authority !== undefined && isAllowedAuthority(authority)
    }
    case 'mailto':
    case 'tel':
      return context === 'navigation'
    case 'data': {
      const type = DATA_MEDIA.exec(url)?.[1]?.toLowerCase()
      // An SVG can carry script.
      return context === 'media' && type !== undefined && type !== 'image/svg+xml'
    }
    default:
      return false
  }
}
