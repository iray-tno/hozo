// A picture drawn on one surface: Canvas 2D on the Web, Skia on React Native.
// Every kind of shape the package has is here once. The bars and the target
// are named and take a press, so a screen reader finds them too. Each is also
// a tab stop, and `Canvas` draws the ring around the one the keyboard is on.

import { Canvas } from '@hozo/canvas'
import { Button, Text, View } from '@hozo/primitives'
import { Heading, Paragraph } from '@hozo/typography'
import { type ComponentType, type ReactNode, useState } from 'react'
import { type Camera, type Motion, viewport } from './canvas-viewport.ts'

const weeks = [
  { name: 'Mon', km: 12 },
  { name: 'Tue', km: 21 },
  { name: 'Wed', km: 8 },
  { name: 'Thu', km: 27 },
  { name: 'Fri', km: 18 },
]
const TARGET = 20
const FLOOR = 130
const height = (km: number) => km * 3.5

export function CanvasDemo() {
  const [chosen, setChosen] = useState('Press a bar, or the target line.')
  return (
    <View className="w-full max-w-xl gap-4 rounded-2xl bg-white p-6">
      <Heading level={1} className="text-2xl font-bold text-slate-900">
        Canvas
      </Heading>
      <Paragraph className="text-base text-slate-700">Kilometres run each day.</Paragraph>
      <View className="items-center">
        <Canvas
          width={280}
          height={160}
          viewBox={[0, 0, 280, 160]}
          accessibilityLabel="Kilometres run each day, Monday to Friday"
        >
          <Canvas.RoundedRect
            x={0}
            y={0}
            width={280}
            height={160}
            radius={12}
            fill={{
              kind: 'linear',
              from: { x: 0, y: 0 },
              to: { x: 0, y: 160 },
              stops: [
                { offset: 0, color: '#e0f2fe' },
                { offset: 1, color: '#f8fafc' },
              ],
            }}
          />
          <Canvas.Circle cx={248} cy={28} radius={12} className="fill-amber-400" />
          <Canvas.Clip x={0} y={0} width={280} height={FLOOR}>
            <Canvas.Ellipse
              cx={70}
              cy={150}
              radiusX={110}
              radiusY={50}
              className="fill-green-200"
            />
          </Canvas.Clip>
          <Canvas.Path
            path={`M0 ${FLOOR} L280 ${FLOOR} L280 ${FLOOR + 2} L0 ${FLOOR + 2} Z`}
            className="fill-slate-400"
          />
          <Canvas.Group transform={{ translateX: 20 }}>
            {weeks.map(({ name, km }, i) => (
              <Canvas.Rect
                key={name}
                x={i * 48}
                y={FLOOR - height(km)}
                width={36}
                height={height(km)}
                className="fill-blue-600"
                accessibilityLabel={`${name}, ${km} kilometres`}
                onPress={() => setChosen(`${name}: ${km} km`)}
              />
            ))}
            {weeks.map(({ name }, i) => (
              <Canvas.Text
                key={name}
                text={name}
                x={i * 48 + 18}
                y={150}
                fontSize={12}
                textAlign="center"
                fill="#334155"
                // Each bar's own name has said it.
                decorative
              />
            ))}
          </Canvas.Group>
          <Canvas.Line
            x1={12}
            y1={FLOOR - height(TARGET)}
            x2={268}
            y2={FLOOR - height(TARGET)}
            stroke="#be123c"
            strokeWidth={3}
            lineCap="round"
            accessibilityLabel={`Target, ${TARGET} kilometres`}
            onPress={() => setChosen(`Target: ${TARGET} km`)}
          />
        </Canvas>
      </View>
      <Text accessibilityLiveRegion="polite" className="text-base text-slate-700">
        {chosen}
      </Text>
    </View>
  )
}

export { pinch } from './canvas-viewport.ts'

export interface NavigationProps {
  children: ReactNode
  navigate: (motion: Motion | 'reset') => void
  width: number
  height: number
}

const stations = [
  { name: 'Park', x: 30, y: 112 },
  { name: 'Museum', x: 100, y: 60 },
  { name: 'Pier', x: 194, y: 60 },
]
const bounds = [0, 0, 280, 180] as const

export function ViewportDemo({
  Navigation,
  hint,
}: {
  Navigation: ComponentType<NavigationProps>
  hint: string
}) {
  const [camera, setCamera] = useState<Camera>()
  const [selected, select] = useState('Select a station.')
  const [tall, setTall] = useState(false)
  const layout = { width: 280, height: tall ? 260 : 180, viewBox: bounds }
  const view = viewport(layout, camera)
  if (!view) return null
  const navigate: NavigationProps['navigate'] = (motion) =>
    setCamera((current) =>
      motion === 'reset' ? undefined : viewport(layout, current)?.move(motion),
    )
  const { middle } = view
  const controls = [
    ['Zoom in', 2, 0, 0],
    ['Zoom out', 0.5, 0, 0],
    ['Left', 1, 32, 0],
    ['Right', 1, -32, 0],
    ['Up', 1, 0, 32],
    ['Down', 1, 0, -32],
  ] as const
  return (
    <View className="max-w-sm items-center gap-3 rounded-xl bg-white p-3">
      <Heading level={1} className="text-xl font-bold text-slate-900">
        Harbour line
      </Heading>
      <Text className="text-slate-700">{hint}</Text>
      <Navigation navigate={navigate} width={layout.width} height={layout.height}>
        <Canvas {...view.surface} accessibilityLabel="Harbour line stations">
          <Canvas.Rect width={280} height={180} fill="#e0f2fe" />
          <Canvas.Group transform={{ translateX: 20, translateY: 10 }}>
            <Canvas.Path path="M30 112 L48 112 L100 60 L194 60" stroke="#0369a1" strokeWidth={6} />
            {stations.map(({ name, x, y }) => (
              <Canvas.Group key={name} transform={{ translateX: x, translateY: y }}>
                <Canvas.Circle
                  cx={0}
                  cy={0}
                  radius={14}
                  fill={selected === name ? '#fbbf24' : '#ffffff'}
                  stroke="#0c4a6e"
                  strokeWidth={4}
                  accessibilityLabel={name}
                  onPress={() => select(name)}
                />
                <Canvas.Text
                  x={0}
                  y={-22}
                  text={name}
                  textAlign="center"
                  fontSize={12}
                  fill="#0c4a6e"
                  decorative
                />
              </Canvas.Group>
            ))}
          </Canvas.Group>
        </Canvas>
      </Navigation>
      <Text accessibilityLiveRegion="polite" className="text-slate-900">
        {`${selected} · ${Math.round(view.zoom * 100)}%`}
      </Text>
      <View className="flex-row flex-wrap justify-center gap-2">
        {controls.map(([label, factor, x, y]) => (
          <Button
            key={label}
            className="rounded-lg bg-sky-100 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onPress={() =>
              navigate({ factor, from: middle, to: { x: middle.x + x, y: middle.y + y } })
            }
          >
            <Text className="text-sky-950">{label}</Text>
          </Button>
        ))}
        <Button
          className="rounded-lg bg-sky-100 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          onPress={() => setTall(!tall)}
        >
          <Text className="text-sky-950">Resize</Text>
        </Button>
        <Button
          className="rounded-lg bg-sky-100 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          onPress={() => navigate('reset')}
        >
          <Text className="text-sky-950">Reset</Text>
        </Button>
      </View>
    </View>
  )
}
