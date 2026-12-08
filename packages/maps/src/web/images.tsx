import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ImagesProps } from '../types.js'
import { useMapContext } from './context.js'

function entryOf(value: ImagesProps['images'][string]) {
  return typeof value === 'string' ? { source: value, sdf: false } : { sdf: false, ...value }
}

/**
 * Icons for symbol layers. Each is fetched and registered under its name;
 * a layer that asks for it before it arrives draws it once it has.
 */
export function Images({ images, onImageMissing }: ImagesProps) {
  const { map, styleGeneration } = useMapContext('Images')
  const key = JSON.stringify(Object.entries(images).map(([name, value]) => [name, entryOf(value)]))

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `images`; `styleGeneration` registers them again after `setStyle`.
  useLayoutEffect(() => {
    let cancelled = false
    const names: string[] = []
    for (const [name, value] of Object.entries(images)) {
      const { source, sdf } = entryOf(value)
      names.push(name)
      map.loadImage(source).then(
        ({ data }) => {
          if (cancelled || !map.style) return
          if (map.hasImage(name)) map.updateImage(name, data)
          else map.addImage(name, data, { sdf })
        },
        (error: unknown) => console.error(`@hozo/maps: could not load the image "${name}".`, error),
      )
    }
    return () => {
      cancelled = true
      for (const name of names) {
        if (map.style && map.hasImage(name)) map.removeImage(name)
      }
    }
  }, [map, key, styleGeneration])

  const latest = useRef(onImageMissing)
  latest.current = onImageMissing
  useEffect(() => {
    const missing = (event: { id: string }) => {
      if (!(event.id in images)) latest.current?.({ image: event.id })
    }
    map.on('styleimagemissing', missing)
    return () => {
      map.off('styleimagemissing', missing)
    }
  }, [map, images])

  return null
}
