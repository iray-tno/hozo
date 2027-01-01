import { height, PngDemo, PngScene, verifyPixels, width } from '@hozo/example-showcase/canvas-png'
import { AlphaType, ColorType, ImageFormat, Skia } from '@shopify/react-native-skia'
import type { Meta, StoryObj } from '@storybook/react-native'
import { type ComponentRef, useCallback, useRef } from 'react'
import { findNodeHandle, PixelRatio, View } from 'react-native'
import { withScene } from './scene.tsx'

function verifyPng(bytes: Uint8Array) {
  const data = Skia.Data.fromBytes(bytes)
  try {
    const decoded = Skia.Image.MakeImageFromEncoded(data)
    if (!decoded) throw new Error('Cannot decode PNG')
    try {
      const w = decoded.width()
      const h = decoded.height()
      const pixels = decoded.readPixels(0, 0, {
        width: w,
        height: h,
        colorType: ColorType.RGBA_8888,
        alphaType: AlphaType.Unpremul,
      })
      if (!(pixels instanceof Uint8Array)) throw new Error('Cannot read PNG pixels')
      verifyPixels(w, h, PixelRatio.get(), pixels)
      return { width: w, height: h, bytes }
    } finally {
      decoded.dispose()
    }
  } finally {
    data.dispose()
  }
}

function NativePng() {
  const surface = useRef<ComponentRef<typeof View>>(null)
  const capture = useCallback(async () => {
    const tag = findNodeHandle(surface.current)
    if (!tag) throw new Error('Canvas not mounted')
    const image = await Skia.Image.MakeImageFromViewTag(tag)
    if (!image) throw new Error('Canvas unavailable')
    try {
      return verifyPng(image.encodeToBytes(ImageFormat.PNG))
    } finally {
      image.dispose()
    }
  }, [])
  return (
    <PngDemo capture={capture} autoCheckLabel="PNG verified">
      <View ref={surface} collapsable={false} style={{ width, height }}>
        <PngScene texture={require('../../showcase/assets/canvas-emerald.png')} />
      </View>
    </PngDemo>
  )
}
const meta = {
  title: 'Media/Canvas PNG',
  component: NativePng,
  decorators: [withScene],
} satisfies Meta<typeof NativePng>
export default meta
export const Default: StoryObj<typeof meta> = {}
