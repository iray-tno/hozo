import { useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three'

import { ThreeCanvas as PortableThreeCanvas } from '../src/index.ts'
import { type ThreeCanvasHandle, ThreeCanvas as WebGLThreeCanvas } from '../src/webgl-renderer.tsx'

interface FrameRecord {
  delta: number
  elapsed: number
}

interface ProbeState {
  invalidateDemand: () => void
  portableAlways: { frames: FrameRecord[] }
  webglAlways: { frames: FrameRecord[]; renders: number }
  webglDemand: { renders: number }
}

declare global {
  interface Window {
    __hozoThreeProbe: ProbeState
  }
}

const probe: ProbeState = {
  invalidateDemand: () => undefined,
  portableAlways: { frames: [] },
  webglAlways: { frames: [], renders: 0 },
  webglDemand: { renders: 0 },
}
window.__hozoThreeProbe = probe

function makeScene() {
  const scene = new Scene()
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: '#2563eb' }))
  scene.add(mesh)
  const camera = new PerspectiveCamera(50, 200 / 120, 0.1, 100)
  camera.position.z = 3
  return { camera, mesh, scene }
}

function countingWebGLRenderer(counter: { renders: number }) {
  return (canvas: HTMLCanvasElement, options: ConstructorParameters<typeof WebGLRenderer>[0]) => {
    const renderer = new WebGLRenderer({ ...options, canvas })
    const originalRender = renderer.render.bind(renderer)
    renderer.render = (scene, camera) => {
      counter.renders += 1
      return originalRender(scene, camera)
    }
    return renderer
  }
}

function App() {
  const webglAlwaysScene = useMemo(makeScene, [])
  const webglDemandScene = useMemo(makeScene, [])
  const portableAlwaysScene = useMemo(makeScene, [])
  const demandRef = useRef<ThreeCanvasHandle>(null)
  probe.invalidateDemand = () => demandRef.current?.invalidate()

  const createAlwaysRenderer = useMemo(() => countingWebGLRenderer(probe.webglAlways), [])
  const createDemandRenderer = useMemo(() => countingWebGLRenderer(probe.webglDemand), [])

  return (
    <div>
      <div id="spacer" style={{ height: 6000 }} />
      <div id="stage" style={{ display: 'flex', gap: 16 }}>
        <WebGLThreeCanvas
          id="always-webgl"
          decorative
          scene={webglAlwaysScene.scene}
          camera={webglAlwaysScene.camera}
          width={200}
          height={120}
          frameloop="always"
          createRenderer={createAlwaysRenderer}
          onFrame={({ delta, elapsed }) => {
            webglAlwaysScene.mesh.rotation.y += delta
            probe.webglAlways.frames.push({ delta, elapsed })
          }}
        />
        <WebGLThreeCanvas
          id="demand-webgl"
          ref={demandRef}
          decorative
          scene={webglDemandScene.scene}
          camera={webglDemandScene.camera}
          width={200}
          height={120}
          frameloop="demand"
          createRenderer={createDemandRenderer}
        />
        <div id="always-portable-wrap">
          <PortableThreeCanvas
            decorative
            scene={portableAlwaysScene.scene}
            camera={portableAlwaysScene.camera}
            width={200}
            height={120}
            frameloop="always"
            onFrame={({ delta, elapsed }) => {
              portableAlwaysScene.mesh.rotation.y += delta
              probe.portableAlways.frames.push({ delta, elapsed })
            }}
          />
        </div>
      </div>
    </div>
  )
}

const mount = document.getElementById('app')
if (!mount) throw new Error('missing #app mount')
createRoot(mount).render(<App />)
