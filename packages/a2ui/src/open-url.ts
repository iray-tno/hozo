/** Opens a link the URL policy has allowed, without giving the page it opens this one. */
export function openUrl(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer')
}
