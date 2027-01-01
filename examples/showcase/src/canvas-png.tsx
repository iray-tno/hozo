import { Canvas } from '@hozo/canvas'
import { Button, Text, View } from '@hozo/primitives'
import { type ReactNode, useEffect, useState } from 'react'
import { height, width } from './png-pixels.ts'

export { height, verifyPixels, width } from './png-pixels.ts'

// A local 4x4 emerald PNG. The fixture accepts no user-provided resource URLs.
const texture =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGMQ2NkIRwzEcQARghShAIG8lgAAAABJRU5ErkJggg=='

export function PngScene() {
  return (
    <Canvas
      width={width}
      height={height}
      viewBox={[10, 5, width, height]}
      accessibilityLabel="Blue path and green image above the word Harbour"
    >
      <Canvas.Group transform={{ translateX: 20, translateY: 15 }}>
        <Canvas.Group transform={{ translateX: 4 }}>
          <Canvas.Clip x={0} y={0} width={48} height={40}>
            <Canvas.Path path="M0 0 H75 V40 H0 Z" fill="#2563eb" />
          </Canvas.Clip>
          <Canvas.TriangleMesh
            vertices={[
              { x: 76, y: 0 },
              { x: 116, y: 0 },
              { x: 116, y: 40 },
              { x: 76, y: 40 },
            ]}
            indices={[0, 1, 2, 0, 2, 3]}
            texture={{
              source: texture,
              filter: 'nearest',
              coordinates: [
                { x: 0, y: 0 },
                { x: 1, y: 0 },
                { x: 1, y: 1 },
                { x: 0, y: 1 },
              ],
            }}
          />
          <Canvas.Text text="Harbour" x={0} y={70} fontSize={18} fill="#0f172a" decorative />
        </Canvas.Group>
      </Canvas.Group>
    </Canvas>
  )
}

export function PngDemo({
  children,
  capture,
  autoCheckLabel,
}: {
  autoCheckLabel?: string
  children: ReactNode
  capture: () => Promise<{ bytes: Uint8Array; width: number; height: number }>
}) {
  const [status, setStatus] = useState('Check the current viewport.')
  const [busy, setBusy] = useState(Boolean(autoCheckLabel))
  const [verified, setVerified] = useState(false)
  const [request, setRequest] = useState(0)

  // The device walk opens a story without pressing its buttons. Wait for a
  // decoded frame, since the first layout can precede both Skia and the image.
  useEffect(() => {
    if (!autoCheckLabel && !request) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    async function attempt(left: number) {
      try {
        const png = await capture()
        if (cancelled) return
        setStatus(`Verified PNG · ${png.width} × ${png.height} · ${png.bytes.length} bytes`)
        setVerified(true)
      } catch (error) {
        if (cancelled) return
        if (left > 0) {
          timer = setTimeout(() => attempt(left - 1), 250)
          return
        }
        setStatus(error instanceof Error ? error.message : 'PNG capture failed')
      }
      setBusy(false)
    }
    if (request) void attempt(0)
    else timer = setTimeout(() => attempt(12), 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [autoCheckLabel, capture, request])

  function check() {
    if (busy) return
    setBusy(true)
    setVerified(false)
    setRequest((n) => n + 1)
  }
  return (
    <View className="items-start gap-4 rounded-xl bg-white p-4">
      {children}
      <Button
        className="rounded-lg bg-blue-700 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        onPress={check}
        disabled={busy}
      >
        <Text className="text-white">Verify PNG</Text>
      </Button>
      {autoCheckLabel && verified ? <Text className="text-slate-900">{autoCheckLabel}</Text> : null}
      <Text className="text-slate-900" accessibilityLiveRegion="polite">
        {status}
      </Text>
    </View>
  )
}
