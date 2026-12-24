import { Button, Section, Text, View } from '@hozo/core'

export interface TaskToggleProps {
  taskId: string
  title: string
  done: boolean
  step: number
  locked: boolean
}

/**
 * Interactive standalone widget demonstrating declarative native actions
 * (`data-widget-action` + typed `data-widget-*` scalar payloads) that compile
 * across Web, React Native, SwiftUI (iOS 17+ `Button(intent:)` with `AppIntent`),
 * and Android Jetpack Glance 1.1 (`actionRunCallback<ActionCallback>` with
 * `actionParametersOf`) with zero JavaScript runtime.
 */
export function TaskToggleWidget({ taskId, title, done, step, locked }: TaskToggleProps) {
  return (
    <Section
      className="flex-col gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 ios:shadow-sm ios:border ios:border-slate-200"
      accessibilityLabel={`Task ${title}`}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-bold text-slate-900 dark:text-slate-50">{title}</Text>
        <Text
          className={
            done ? 'text-xs font-medium text-emerald-600' : 'text-xs font-medium text-amber-600'
          }
        >
          {done ? 'Done' : 'Pending'}
        </Text>
      </View>

      <View className="flex-row items-center gap-2">
        <Button
          data-widget-action="ToggleTask"
          data-widget-task-id={taskId}
          data-widget-completed={!done}
          data-widget-step={step + 1}
          disabled={locked}
          className="px-3 py-1 rounded-md bg-indigo-600 text-xs font-bold text-white"
        >
          {done ? 'Reopen' : 'Complete'}
        </Button>

        <Button
          data-widget-action="refresh-tasks"
          className="px-3 py-1 rounded-md bg-slate-200 dark:bg-slate-700 text-xs font-medium text-slate-900 dark:text-slate-50"
        >
          Refresh
        </Button>

        <Button href={`hozo://tasks/${taskId}`} className="text-xs font-bold text-blue-600">
          Open
        </Button>
      </View>
    </Section>
  )
}
