// A picture drawn on one surface: Canvas 2D on the Web, Skia on React Native.
// Every kind of shape the package has is here once. The bars and the target
// are named and take a press, so a screen reader finds them too.
//
// Each is also a tab stop, whose control is out of sight: the browser's focus
// ring cannot be seen, so the picture draws one from `onActiveChange`.

import { Canvas } from '@hozo/canvas'
import { Text, View } from '@hozo/primitives'
import { Heading, Paragraph } from '@hozo/typography'
import { useState } from 'react'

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
  const [active, setActive] = useState<string>()
  const follow = (name: string) => (event: unknown) =>
    setActive((current) => (event ? name : current === name ? undefined : current))
  const bar = weeks.findIndex(({ name }) => name === active)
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
                onActiveChange={follow(name)}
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
            onActiveChange={follow('target')}
          />
          {bar >= 0 && (
            <Canvas.RoundedRect
              x={bar * 48 + 17}
              y={FLOOR - height(weeks[bar]?.km ?? 0) - 3}
              width={42}
              height={height(weeks[bar]?.km ?? 0) + 6}
              radius={4}
              stroke="#0f172a"
              strokeWidth={2}
            />
          )}
          {active === 'target' && (
            <Canvas.RoundedRect
              x={7}
              y={FLOOR - height(TARGET) - 5}
              width={266}
              height={10}
              radius={5}
              stroke="#0f172a"
              strokeWidth={2}
            />
          )}
        </Canvas>
      </View>
      <Text accessibilityLiveRegion="polite" className="text-base text-slate-700">
        {chosen}
      </Text>
    </View>
  )
}
