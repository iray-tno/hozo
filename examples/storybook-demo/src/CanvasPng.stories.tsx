import { height, PngDemo, PngScene, verifyPixels, width } from '@hozo/example-showcase/canvas-png'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useRef } from 'react'
import texture from '../../showcase/assets/canvas-emerald.png'

async function snapshot(canvas: HTMLCanvasElement) {
  await document.fonts.ready
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error('PNG encoder unavailable'))),
      'image/png',
    ),
  )
  const bitmap = await createImageBitmap(blob)
  try {
    const { width: w, height: h } = bitmap
    const copy = document.createElement('canvas')
    copy.width = w
    copy.height = h
    const context = copy.getContext('2d')
    if (!context) throw new Error('Cannot read PNG pixels')
    context.drawImage(bitmap, 0, 0)
    verifyPixels(w, h, window.devicePixelRatio, context.getImageData(0, 0, w, h).data)
    return { width: w, height: h, bytes: new Uint8Array(await blob.arrayBuffer()) }
  } finally {
    bitmap.close()
  }
}

function WebPng() {
  const surface = useRef<HTMLDivElement>(null)
  return (
    <PngDemo
      capture={async () => {
        const canvas = surface.current?.querySelector('canvas')
        if (!canvas) throw new Error('Canvas unavailable')
        return snapshot(canvas)
      }}
    >
      <div ref={surface} style={{ width, height }}>
        <PngScene texture={texture} />
      </div>
    </PngDemo>
  )
}
const meta = { title: 'Media/Canvas PNG', component: WebPng } satisfies Meta<typeof WebPng>
export default meta
export const Default: StoryObj<typeof meta> = {}
