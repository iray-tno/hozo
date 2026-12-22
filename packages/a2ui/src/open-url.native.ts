import { Linking } from 'react-native'

/** Opens a link the URL policy has allowed, in the browser, mail or phone app. */
export function openUrl(url: string): void {
  // Rejects when no app takes the link, such as `tel:` on a tablet.
  Linking.openURL(url).catch(() => {})
}
