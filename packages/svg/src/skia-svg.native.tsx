import { type ComponentType, createElement, forwardRef, useEffect, useMemo, useState } from 'react'
import { type LayoutChangeEvent, Platform, StyleSheet } from 'react-native'
import * as NativeSvg from 'react-native-svg'
import { AndroidSvg } from './blur.native.tsx'
import { extractSvgFilterScene, parseSvgNumber } from './filter-graph.ts'
import {
  renderSvgFilterSceneToPicture,
  type SkImageLike,
  type SkiaFilterRuntime,
} from './skia-filters.ts'

interface SkiaDataFactoryLike {
  fromURI(uri: string): Promise<unknown>
  fromBase64(base64: string): unknown
}

interface SkiaImageFactoryLike {
  MakeImageFromEncoded(encoded: unknown): SkImageLike | null
}

interface SkiaRuntimeModule {
  Skia: SkiaFilterRuntime & {
    Data?: SkiaDataFactoryLike
    Image?: SkiaImageFactoryLike
  }
  Canvas: ComponentType<Record<string, unknown>>
  Picture: ComponentType<{ picture: unknown }>
}

function resolveSkiaModule(): SkiaRuntimeModule | null {
  try {
    // Metro treats `require` inside `try` as optional, so apps that do not
    // install `@shopify/react-native-skia` still bundle without error.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@shopify/react-native-skia') as Partial<SkiaRuntimeModule>
    if (!mod.Skia || !mod.Canvas || !mod.Picture) return null
    return { Skia: mod.Skia, Canvas: mod.Canvas, Picture: mod.Picture }
  } catch {
    return null
  }
}

let cachedSkiaModule: SkiaRuntimeModule | null | undefined
let warnedMissingSkia = false

function getSkiaModule(): SkiaRuntimeModule | null {
  if (cachedSkiaModule === undefined) cachedSkiaModule = resolveSkiaModule()
  return cachedSkiaModule
}

function numericDimension(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.length > 0 && !trimmed.endsWith('%')) {
      const parsed = parseSvgNumber(trimmed, Number.NaN)
      if (Number.isFinite(parsed) && parsed > 0) return parsed
    }
  }
  return undefined
}

async function decodeSkiaImage(
  skia: SkiaRuntimeModule['Skia'],
  href: string,
): Promise<SkImageLike | null> {
  if (!skia.Data || !skia.Image) return null
  try {
    const base64Match = href.match(/^data:[^;,]+;base64,(.+)$/i)
    const data = base64Match ? skia.Data.fromBase64(base64Match[1]!) : await skia.Data.fromURI(href)
    return skia.Image.MakeImageFromEncoded(data)
  } catch {
    return null
  }
}

/**
 * Native `<Svg>` host engaged only when the tree includes one of Hozo's 16
 * self-implemented SVG filter primitives. Parses the filter DAG, compiles every
 * primitive into Skia `ImageFilter` / SkSL `RuntimeEffect` nodes, and renders
 * the scene through `@shopify/react-native-skia`'s `<Canvas>` + `<Picture>`.
 */
export const SkiaFilteredSvg = forwardRef<
  NativeSvg.Svg,
  NativeSvg.SvgProps & { className?: string }
>((props, ref) => {
  const skiaModule = getSkiaModule()
  const [layout, setLayout] = useState<{ width: number; height: number }>()
  const [images, setImages] = useState<ReadonlyMap<string, SkImageLike>>(() => new Map())

  const flatStyle = StyleSheet.flatten(props.style)
  const fixedWidth = numericDimension(props.width ?? flatStyle?.width)
  const fixedHeight = numericDimension(props.height ?? flatStyle?.height)
  const resolvedWidth = fixedWidth ?? layout?.width
  const resolvedHeight = fixedHeight ?? layout?.height

  const scene = useMemo(
    () =>
      extractSvgFilterScene(
        {
          width: resolvedWidth ?? props.width,
          height: resolvedHeight ?? props.height,
          viewBox: props.viewBox,
          preserveAspectRatio: props.preserveAspectRatio,
        },
        props.children,
      ),
    [
      resolvedWidth,
      resolvedHeight,
      props.width,
      props.height,
      props.viewBox,
      props.preserveAspectRatio,
      props.children,
    ],
  )

  const imageKey = scene.imageHrefs.join('\0')

  useEffect(() => {
    const resolved = getSkiaModule()
    if (!resolved || imageKey.length === 0) return
    const hrefs = imageKey.split('\0')
    let cancelled = false
    void Promise.all(
      hrefs.map(async (href) => [href, await decodeSkiaImage(resolved.Skia, href)] as const),
    ).then((entries) => {
      if (cancelled) return
      const next = new Map<string, SkImageLike>()
      for (const [href, img] of entries) {
        if (img) next.set(href, img)
      }
      setImages(next)
    })
    return () => {
      cancelled = true
    }
  }, [imageKey])

  const picture = useMemo(() => {
    const resolved = getSkiaModule()
    if (!resolved) return null
    return renderSvgFilterSceneToPicture(resolved.Skia, scene, images)
  }, [scene, images])

  if (!skiaModule) {
    if (!warnedMissingSkia) {
      warnedMissingSkia = true
      console.warn(
        '[hozo] Extended SVG filters require `@shopify/react-native-skia`, which is not installed; ' +
          'falling back to `react-native-svg` without those filter effects.',
      )
    }
    return Platform.OS === 'android' ? (
      <AndroidSvg {...props} ref={ref} />
    ) : (
      <NativeSvg.Svg {...props} ref={ref} />
    )
  }

  const SkiaCanvas = skiaModule.Canvas
  const SkiaPicture = skiaModule.Picture
  const needsLayout = fixedWidth === undefined || fixedHeight === undefined
  const handleLayout = (event: LayoutChangeEvent) => {
    props.onLayout?.(event)
    if (!needsLayout) return
    const { width, height } = event.nativeEvent.layout
    setLayout((prev) =>
      prev?.width === width && prev.height === height ? prev : { width, height },
    )
  }

  const sizeStyle = {
    width: fixedWidth ?? (flatStyle?.width !== undefined ? undefined : scene.width),
    height: fixedHeight ?? (flatStyle?.height !== undefined ? undefined : scene.height),
  }

  return createElement(
    SkiaCanvas,
    {
      style: [sizeStyle, props.style],
      accessible: props.accessible,
      accessibilityLabel: props.accessibilityLabel,
      accessibilityRole: props.accessibilityRole,
      testID: props.testID,
      onLayout: needsLayout || props.onLayout ? handleLayout : undefined,
    },
    picture ? createElement(SkiaPicture, { picture }) : null,
  )
})
SkiaFilteredSvg.displayName = 'HozoSkiaFilteredSvg'
