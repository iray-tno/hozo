// A bar to drag inside a chart that scrolls the same way, which could take the
// touch instead. `scripts/gantt-drag.mjs` does it with a finger, on both platforms.

import { Text, View } from '@hozo/core'
import { GanttChart, type GanttTask } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { withScene } from './scene.tsx'

const plan: GanttTask[] = [
  // Wednesday and Thursday.
  { id: 'held', title: 'Held', start: { year: 2027, month: 1, day: 6 }, effort: 2 },
  { id: 'other', title: 'Other', start: { year: 2027, month: 1, day: 12 }, effort: 3 },
]

function GanttDrag() {
  const [tasks, setTasks] = useState(plan)
  const [changes, setChanges] = useState(0)
  return (
    <View>
      <Text>{`Changes: ${changes}`}</Text>
      <GanttChart
        tasks={tasks}
        today={{ year: 2027, month: 1, day: 4 }}
        locale="en-US"
        defaultScale="week"
        defaultSelectedTaskId="held"
        onTasksChange={(changed) => {
          setChanges((count) => count + 1)
          setTasks((before) =>
            before.map((task) => ({ ...task, ...changed.find(({ id }) => id === task.id) })),
          )
        }}
      />
    </View>
  )
}

const meta = {
  title: 'Diagnostics/Gantt drag',
  component: GanttDrag,
  decorators: [withScene],
} satisfies Meta<typeof GanttDrag>
export default meta
export const Default: StoryObj<typeof meta> = {}
