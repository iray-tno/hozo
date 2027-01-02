import { useThree } from '@react-three/fiber'
import { type ComponentType, type ReactNode, StrictMode, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import {
  BoxGeometry,
  DataTexture,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
} from 'three'

import { ThreeCanvas as R3FThreeCanvas } from '../src/r3f.tsx'
import type { ThreeCanvasHandle } from '../src/web-surface.tsx'
import { ThreeCanvas as WebGLThreeCanvas } from '../src/webgl-renderer.tsx'
import { ThreeCanvas as WebGPUThreeCanvas } from '../src/webgpu.tsx'

export interface ContextLossCase {
  backend: () => string
  destroyDevice: () => void
  camera: () => number[]
  errors: string[]
  invalidate: () => void
  memory: () => { geometries: number; textures: number }
  presses: number
  renderers: number
  setMounted: (mounted: boolean) => void
}

declare global {
  interface Window {
    __hozoContextLoss: Record<string, ContextLossCase>
  }
}

window.__hozoContextLoss = {}

// Four flat colours: a box that lost its texture is black or white, not these.
function makeContent() {
  const texture = new DataTexture(
    new Uint8Array([220, 38, 38, 255, 37, 99, 235, 255, 22, 163, 74, 255, 234, 179, 8, 255]),
    2,
    2,
  )
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.needsUpdate = true
  const mesh = new Mesh(new BoxGeometry(1.4, 1.4, 0.1), new MeshBasicMaterial({ map: texture }))
  mesh.name = 'Tile'
  const camera = new PerspectiveCamera(50, 200 / 120, 0.1, 100)
  // Off centre, so that a camera put back to its defaults moves the picture.
  camera.position.set(0.25, 0.1, 3)
  const scene = new Scene()
  scene.add(mesh)
  return { camera, mesh, scene }
}

interface GPUDeviceLike {
  destroy(): void
}

interface CaseProps {
  frameloop: 'always' | 'demand'
  id: string
}

interface RendererLike {
  backend?: { device?: GPUDeviceLike; isWebGPUBackend?: boolean }
  info: { memory: { geometries: number; textures: number } }
}

function useCase(id: string) {
  const [mounted, setMounted] = useState(true)
  const content = useMemo(makeContent, [])
  const record = useMemo(() => {
    const created: ContextLossCase = {
      backend: () => 'none',
      destroyDevice: () => undefined,
      camera: () => content.camera.matrixWorld.toArray(),
      errors: [],
      invalidate: () => undefined,
      memory: () => ({ geometries: -1, textures: -1 }),
      presses: 0,
      renderers: 0,
      setMounted: () => undefined,
    }
    return created
  }, [content])
  window.__hozoContextLoss[id] = record
  record.setMounted = (next) => flushSync(() => setMounted(next))
  const onCreated = (renderer: RendererLike) => {
    record.renderers += 1
    record.backend = () => (renderer.backend?.isWebGPUBackend ? 'webgpu' : 'webgl')
    record.destroyDevice = () => renderer.backend?.device?.destroy()
    record.memory = () => ({
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    })
  }
  return { content, mounted, onCreated, record }
}

function DirectCase({
  Surface,
  frameloop,
  id,
  rendererOptions,
}: CaseProps & { Surface: typeof WebGLThreeCanvas; rendererOptions?: object }) {
  const { content, mounted, onCreated, record } = useCase(id)
  if (!mounted) return null
  return (
    <Surface
      ref={(handle: ThreeCanvasHandle | null) => {
        if (handle) record.invalidate = () => handle.invalidate()
      }}
      accessibilityLabel={id}
      camera={content.camera}
      scene={content.scene}
      width={200}
      height={120}
      pixelRatio={1}
      frameloop={frameloop}
      rendererOptions={rendererOptions}
      onCreated={onCreated}
      onError={(error) => record.errors.push(String(error))}
      onObjectPress={() => {
        record.presses += 1
      }}
    />
  )
}

function Bridge({ record }: { record: ContextLossCase }) {
  const invalidate = useThree((state) => state.invalidate)
  record.invalidate = () => invalidate()
  return null
}

function R3FCase({ frameloop, id }: CaseProps) {
  const { content, mounted, onCreated, record } = useCase(id)
  if (!mounted) return null
  return (
    <R3FThreeCanvas
      accessibilityLabel={id}
      camera={content.camera}
      dpr={1}
      flat
      frameloop={frameloop}
      onCreated={({ gl }) => onCreated(gl)}
      style={{ width: 200, height: 120 }}
    >
      <Bridge record={record} />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a Three object, not an element; R3F raycasts to it */}
      <primitive
        object={content.mesh}
        onClick={() => {
          record.presses += 1
        }}
      />
    </R3FThreeCanvas>
  )
}

const webgpu = WebGPUThreeCanvas as unknown as typeof WebGLThreeCanvas
const cases: [string, ComponentType<{ children?: ReactNode }>][] = []
for (const frameloop of ['demand', 'always'] as const) {
  cases.push(
    [
      `webgl-${frameloop}`,
      () => (
        <DirectCase id={`webgl-${frameloop}`} Surface={WebGLThreeCanvas} frameloop={frameloop} />
      ),
    ],
    [
      `webgpu-fallback-${frameloop}`,
      () => (
        <DirectCase
          id={`webgpu-fallback-${frameloop}`}
          Surface={webgpu}
          frameloop={frameloop}
          rendererOptions={{ forceWebGL: true }}
        />
      ),
    ],
    [`r3f-${frameloop}`, () => <R3FCase id={`r3f-${frameloop}`} frameloop={frameloop} />],
  )
  // WebGPU where the browser has an adapter, and the same backend as above where not.
  cases.push([
    `webgpu-${frameloop}`,
    () => <DirectCase id={`webgpu-${frameloop}`} Surface={webgpu} frameloop={frameloop} />,
  ])
}

const mount = document.getElementById('app')
if (!mount) throw new Error('missing #app mount')
// Strict, as an application's own root usually is: it mounts every effect twice,
// and a renderer disposed on a shared canvas takes the context with it.
createRoot(mount).render(
  <StrictMode>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 200px)', gap: 16 }}>
      {cases.map(([id, Case]) => (
        <div key={id} id={id} style={{ width: 200, height: 120 }}>
          <Case />
        </div>
      ))}
    </div>
  </StrictMode>,
)
