// The part of ErrorBoundary that is the same on Web and Native: catching,
// reporting, resetting and the two fallback stages (decision 017).
//
// This module and both platform halves import React and the host only --
// nothing from Hozo, not even `@hozo/behaviors` for strings. The boundary
// matters most when the failure is in Hozo itself (the style engine, the
// theme, compiled output), and a fallback that goes through any of those can
// throw again for the same reason and leave a blank window.
// `error-boundary.test.ts` holds the imports to that.

import {
  Component,
  type ComponentType,
  createContext,
  createElement,
  type ErrorInfo,
  type ReactNode,
} from 'react'

/** The bare fallback's strings. English by default; an app that localises passes them once. */
export interface ErrorBoundaryLabels {
  title: string
  message: string
  retry: string
  reload: string
  details: string
}

export const defaultErrorBoundaryLabels: ErrorBoundaryLabels = {
  title: 'Something went wrong',
  message: 'This part of the app hit an error it could not recover from.',
  retry: 'Try again',
  reload: 'Reload',
  details: 'Details',
}

export interface FallbackProps {
  /** What was thrown. Not always an `Error`. */
  error: unknown
  /** Clears the caught state and renders `children` again. */
  reset: () => void
}

export interface ErrorBoundaryProps {
  children?: ReactNode
  /**
   * Rendered instead of `children` after a render below throws. It may use
   * Hozo; if it throws too, the bare host fallback renders in its place.
   * Default: the bare host fallback.
   */
  fallback?: ReactNode | ((props: FallbackProps) => ReactNode)
  /**
   * For reporting. Called once per error caught by this boundary or by any
   * boundary inside it, so one `onError` at the root sees them all, nested
   * boundaries included. An error a fallback throws is reported too.
   */
  onError?: (error: unknown, info: ErrorInfo) => void
  /** When any of these change (`Object.is`), a boundary that has caught resets. */
  resetKeys?: readonly unknown[]
  /** Called when the boundary resets, from `reset()` or from `resetKeys`. */
  onReset?: (details: { reason: 'reset' | 'keys' }) => void
  /** The bare fallback's strings. */
  labels?: Partial<ErrorBoundaryLabels>
  /**
   * Whether the bare fallback shows the error's message and stack. Default:
   * in development only, since a production stack is noise to a user and
   * can name what an app would rather not show.
   */
  details?: boolean
}

/** What a platform's bare fallback is given. */
export interface BareFallbackProps extends FallbackProps {
  labels: ErrorBoundaryLabels
  details: boolean
}

/** What was thrown, as text: not every throw is an `Error`. */
export function describeError(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error)
    return { message: `${error.name}: ${error.message}`, stack: error.stack }
  try {
    return { message: String(error) }
  } catch {
    // An object whose `toString` throws is still something that was thrown.
    return { message: Object.prototype.toString.call(error) }
  }
}

type Report = (error: unknown, info: ErrorInfo) => void

// Each boundary hands its children a report that calls its own `onError` and
// then the one it was handed, so an error caught deep in the tree still
// reaches the `onError` at the root. Without it, every nested boundary
// would need the reporter passed down again, and one forgotten boundary is
// a class of errors that never reaches the dashboard.
const ReportContext = createContext<Report | undefined>(undefined)

// A reporter that throws must not take the fallback down with it: the
// reporting service failing is the second problem, not the first.
function call(report: Report | undefined, error: unknown, info: ErrorInfo) {
  try {
    report?.(error, info)
  } catch (failure) {
    console.error(failure)
  }
}

function changed(before: readonly unknown[] = [], after: readonly unknown[] = []) {
  return (
    before.length !== after.length || before.some((key, index) => !Object.is(key, after[index]))
  )
}

// The caller's fallback, rendered as a component of its own so that a
// render function that throws is caught by `Guard`, not by the boundary that
// is already showing it.
function Invoke({
  render,
  props,
}: {
  render: (props: FallbackProps) => ReactNode
  props: FallbackProps
}) {
  return render(props)
}

/** The second stage: if the caller's fallback throws, the bare one replaces it. */
class Guard extends Component<
  { bare: ReactNode; report: Report; children?: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.report(error, info)
  }
  render() {
    return this.state.failed ? this.props.bare : this.props.children
  }
}

/** What a boundary remembers: what it caught, if anything. */
export interface ErrorBoundaryState {
  caught?: { error: unknown }
}

/** One boundary class per platform, around that platform's bare fallback. */
export function createErrorBoundary(
  Bare: ComponentType<BareFallbackProps>,
  development: () => boolean,
) {
  return class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    static contextType = ReportContext
    declare context: Report | undefined
    state: ErrorBoundaryState = {}

    report: Report = (error, info) => {
      call(this.props.onError, error, info)
      call(this.context, error, info)
    }

    static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
      return { caught: { error } }
    }

    componentDidCatch(error: unknown, info: ErrorInfo) {
      this.report(error, info)
    }

    componentDidUpdate(previous: ErrorBoundaryProps, previousState: ErrorBoundaryState) {
      // Only a boundary that had already caught before this update resets:
      // the update that catches can carry changed keys too, and resetting
      // then would throw again at once.
      if (
        this.state.caught &&
        previousState.caught &&
        changed(previous.resetKeys, this.props.resetKeys)
      ) {
        this.reset('keys')
      }
    }

    reset(reason: 'reset' | 'keys') {
      this.setState({ caught: undefined })
      this.props.onReset?.({ reason })
    }

    render() {
      return createElement(ReportContext.Provider, { value: this.report }, this.content())
    }

    content(): ReactNode {
      const { caught } = this.state
      if (!caught) return this.props.children
      const props: FallbackProps = { error: caught.error, reset: () => this.reset('reset') }
      const bare = createElement(Bare, {
        ...props,
        labels: { ...defaultErrorBoundaryLabels, ...this.props.labels },
        details: this.props.details ?? development(),
      })
      const { fallback } = this.props
      if (fallback === undefined) return bare
      return createElement(
        Guard,
        { bare, report: this.report },
        typeof fallback === 'function'
          ? createElement(Invoke, { render: fallback, props })
          : fallback,
      )
    }
  }
}
