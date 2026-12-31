import { CanvasDemo, type NavigationProps, ViewportDemo } from '@hozo/example-showcase/canvas'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useRef } from 'react'

const meta = {
  title: 'Media/Canvas',
  component: CanvasDemo,
} satisfies Meta<typeof CanvasDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}

function WebNavigation({ children, navigate, width, height }: NavigationProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    function wheel(event: WheelEvent) {
      if (!node || !event.shiftKey || event.ctrlKey || event.metaKey) return
      const rect = node.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      event.preventDefault()
      const point = {
        x: ((event.clientX - rect.left) * width) / rect.width,
        y: ((event.clientY - rect.top) * height) / rect.height,
      }
      const delta = event.deltaY || event.deltaX
      navigate({ from: point, to: point, factor: Math.exp(-Math.sign(delta) * 0.15) })
    }
    node.addEventListener('wheel', wheel, { passive: false })
    return () => node.removeEventListener('wheel', wheel)
  }, [navigate, width, height])
  return (
    <div
      ref={ref}
      style={{ width, height }}
      role="group"
      aria-label="Map navigation"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: The map has its own keys independent of station buttons.
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey)
          return
        const from = { x: width / 2, y: height / 2 }
        const to = { ...from }
        let factor = 1
        switch (event.key) {
          case 'ArrowLeft':
            to.x += 32
            break
          case 'ArrowRight':
            to.x -= 32
            break
          case 'ArrowUp':
            to.y += 32
            break
          case 'ArrowDown':
            to.y -= 32
            break
          case '+':
          case '=':
            factor = 2
            break
          case '-':
            factor = 0.5
            break
          case '0':
            break
          default:
            return
        }
        event.preventDefault()
        navigate(event.key === '0' ? 'reset' : { from, to, factor })
      }}
    >
      {children}
    </div>
  )
}

export const Viewport: StoryObj<typeof meta> = {
  render: () => (
    <ViewportDemo
      Navigation={WebNavigation}
      hint="Shift + wheel to zoom. Focus the map for +, −, arrows and 0 to reset."
    />
  ),
}
