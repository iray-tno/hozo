import { height, PngScene, width } from '@hozo/example-showcase/canvas-png'
import { exportScene, serializeCanvasSvg } from '@hozo/example-showcase/canvas-svg'
import type { Meta, StoryObj } from '@storybook/react-vite'
import texture from '../../showcase/assets/canvas-emerald.png?inline'

function WebSvg() {
  const svg = serializeCanvasSvg(exportScene(texture), texture)
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return (
    <div style={{ background: 'white', color: '#0f172a', padding: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <div>
          Canvas
          <div style={{ width, height }}>
            <PngScene texture={texture} />
          </div>
        </div>
        <div>
          SVG
          <img
            style={{ display: 'block' }}
            src={src}
            alt="Blue path and green square above the word Harbour"
          />
        </div>
      </div>
      <a
        className="inline-flex min-h-9 items-center text-blue-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        href={src}
        download="harbour.svg"
      >
        Download SVG
      </a>
    </div>
  )
}

const meta = { title: 'Media/Canvas SVG', component: WebSvg } satisfies Meta<typeof WebSvg>
export default meta
export const Default: StoryObj<typeof meta> = {}
