import { View } from '@hozo/core'
import { type GanttCapacity, GanttChart, type GanttTask, ganttWeekdays } from '@hozo/ui'
import { useState } from 'react'

const people = [
  { id: 'mika', name: 'Mika' },
  { id: 'ravi', name: 'Ravi' },
]

// Ravi spends a fifth of every day on support, and is away on January 20 and 21.
const capacity: GanttCapacity = (person, date) => {
  const share = ganttWeekdays(person, date)
  if (person !== 'ravi') return share
  if (date.month === 1 && (date.day === 20 || date.day === 21)) return 0
  return share * 0.8
}

const plan: GanttTask[] = [
  {
    id: 'research',
    title: 'Research',
    start: { year: 2027, month: 1, day: 12 },
    effort: 3,
    assigneeId: 'mika',
  },
  {
    id: 'design',
    title: 'Design',
    start: { year: 2027, month: 1, day: 15 },
    effort: 4,
    assigneeId: 'mika',
    dependsOn: ['research'],
  },
  {
    id: 'api',
    title: 'API',
    start: { year: 2027, month: 1, day: 15 },
    effort: 4,
    assigneeId: 'ravi',
    dependsOn: ['research'],
  },
  {
    id: 'launch',
    title: 'Launch',
    start: { year: 2027, month: 1, day: 26 },
    effort: 1,
    assigneeId: 'mika',
    dependsOn: ['design', 'api'],
  },
]

export function GanttChartDemo() {
  const [tasks, setTasks] = useState(plan)
  return (
    <View className="w-full max-w-3xl">
      <GanttChart
        title="Spring release"
        people={people}
        tasks={tasks}
        capacity={capacity}
        today={{ year: 2027, month: 1, day: 18 }}
        locale="en-US"
        defaultSelectedTaskId="api"
        onTasksChange={(changes) =>
          setTasks((before) =>
            before.map((task) => ({ ...task, ...changes.find(({ id }) => id === task.id) })),
          )
        }
        onCreateTask={(task) =>
          setTasks((before) => [
            ...before,
            { ...task, id: `new-${before.length}`, title: `Task ${before.length + 1}` },
          ])
        }
      />
    </View>
  )
}
