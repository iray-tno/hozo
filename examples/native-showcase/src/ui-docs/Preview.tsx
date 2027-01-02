// The /docs component previews, on a device (#1159).
//
// One story per docs page, in the files beside this one: a file for each group
// of the docs' sidebar, so that the app lists a component where the docs do.
// They render the demo file the page runs on the Web,
// imported from `apps/landing` rather than copied: the screenshot taken here
// is of the same source. `scripts/android-smoke.mjs` opens each one by its
// story id in the `ui-docs` scenario and captures it.
//
// Each demo is required when its story renders, not imported at the top. A
// demo that fails on React Native is information the docs want to show, and
// it must take down only its own story -- not the Storybook every other
// scenario drives. A render error is caught and shown in place for the same
// reason, so the screenshot shows the failure.
//
// The boundaries are `@hozo/ui`'s, which this file used to write by hand
// (decision 017 cites that one). Its fallback is still this file's own: the
// driver looks for the `UI docs <page> failed` label, and the screenshot
// should say what was thrown.

import { describeError, type FallbackProps, ScrollView, Text, View } from '@hozo/core'
import { ErrorBoundary } from '@hozo/ui'
import type { ComponentType, ErrorInfo } from 'react'

function Failure({ page, error }: { page: string } & Pick<FallbackProps, 'error'>) {
  return (
    <Text accessibilityLabel={`UI docs ${page} failed`} className="text-sm text-hozo-danger-text">
      {`This demo failed on React Native: ${describeError(error).message}`}
    </Text>
  )
}

/**
 * One line the driver collects from logcat, with the stack the screen has no
 * room for. On the outer boundary only: it also sees what the inner one
 * catches, so a reporter on both would log each failure twice.
 */
const report = (page: string) => (error: unknown, info: ErrorInfo) =>
  console.error(
    `[hozo-ui-docs] ${page}: ${describeError(error).message}`,
    describeError(error).stack ?? info.componentStack ?? '',
  )

function Load({ load }: { load: () => ComponentType }) {
  const Demo = load()
  return <Demo />
}

/**
 * The same surface the docs page puts a preview on (`UiStage`), with the
 * marker the driver waits for beside the demo rather than around it. It
 * scrolls, as the page does: a demo taller than the screen was cut off.
 */
export function Preview({ page, load }: { page: string; load: () => ComponentType }) {
  // Outermost too: a failure in the surface itself must be shown and named,
  // not left to Storybook's own boundary, which says only that something
  // went wrong.
  return (
    <ErrorBoundary
      onError={report(page)}
      fallback={({ error }) => <Failure page={page} error={error} />}
    >
      <Surface page={page} load={load} />
    </ErrorBoundary>
  )
}

function Surface({ page, load }: { page: string; load: () => ComponentType }) {
  return (
    <ScrollView className="flex-1 bg-hozo-surface" keyboardShouldPersistTaps="handled">
      <View className="items-start p-6 text-hozo-text">
        <View className="w-full items-start">
          <ErrorBoundary fallback={({ error }) => <Failure page={page} error={error} />}>
            <Load load={load} />
          </ErrorBoundary>
        </View>
        {/* Its own one-point element, accessible so both platforms report it:
          iOS lists no label on a box that is not an accessibility element,
          and making the demo's box one would hide the demo's own tree --
          including the failure the boundary above shows, which the driver
          has to be able to see together with this marker. */}
        <View accessible accessibilityLabel={`UI docs ${page}`} className="size-px" />
      </View>
    </ScrollView>
  )
}
