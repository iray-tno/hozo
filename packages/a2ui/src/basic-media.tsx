/**
 * Players for the Basic Catalog's `Video` and `AudioPlayer`, from
 * `@hozo/media`. An entry of its own because of what they need on React
 * Native: `expo-video` and `expo-audio`. Without it both are links.
 */

import { View } from '@hozo/core'
import { Video } from '@hozo/media'
import { Audio } from '@hozo/media/audio'
import type { A2uiBasicMedia } from './basic-context.tsx'
import { textOf } from './presenter-values.ts'
import { isAllowedUrl } from './url-policy.ts'

export type { A2uiBasicMedia }

/** An address that is not allowed is never requested. */
function mediaUrl(value: unknown): string | undefined {
  const url = textOf(value)
  return url && isAllowedUrl(url, 'media') ? url : undefined
}

export const a2uiBasicMedia: A2uiBasicMedia = {
  Video: ({ props, accessibility, labels }) => {
    const src = mediaUrl(props.url)
    if (!src) return null
    return (
      <View className="w-full">
        <Video
          src={src}
          poster={mediaUrl(props.posterUrl)}
          accessibilityLabel={accessibility.label ?? labels.video}
        />
      </View>
    )
  },
  AudioPlayer: ({ props, accessibility, labels }) => {
    const src = mediaUrl(props.url)
    if (!src) return null
    // The controls show the name they are given, so the description is not said twice.
    const name = accessibility.label ?? textOf(props.description) ?? labels.audio
    return (
      // A sound that fails shows the browser's message, one long word.
      <View className="w-full wrap-anywhere">
        <Audio src={src} accessibilityLabel={name} />
      </View>
    )
  },
}
