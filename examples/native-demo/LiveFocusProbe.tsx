// Device-only probe for #3246: measures Android input focus (`TextInput`) and
// TalkBack accessibility focus across live list updates (insert before focus,
// reorder, remove focused item before/after fallback, empty results, and
// replacement while focus is on an external control).
//
// Opened by `hozonativedemo://live-focus-input` (from `android-smoke.sh`) or
// `hozonativedemo://live-focus-talkback` (from `android-talkback.sh`).
// Logs structured markers (`[hozo-live-focus-input]` / `[hozo-live-focus-tb]`)
// rather than announcing steps so TalkBack speech reflects only real focus and
// live-region transitions.

import { Pressable, Text, TextInput, View } from '@hozo/core'
import { moveAccessibilityFocus } from '@hozo/native'
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, findNodeHandle } from 'react-native'

type HostNode = ComponentRef<typeof View>
type InputNode = ComponentRef<typeof TextInput>
type Row = { id: string; label: string }

const ROW_A: Row = { id: 'a', label: 'Row A' }
const ROW_B: Row = { id: 'b', label: 'Row B' }
const ROW_C: Row = { id: 'c', label: 'Row C' }
const ROW_D: Row = { id: 'd', label: 'Row D' }
const ROW_Z: Row = { id: 'z', label: 'Row Z' }

function moveTalkBackFocus(target: HostNode | null) {
  if (!target) return
  if (moveAccessibilityFocus) {
    void moveAccessibilityFocus(target)
    return
  }
  const tag = findNodeHandle(target)
  if (tag != null) AccessibilityInfo.setAccessibilityFocus(tag)
}

function InputFocusProbe() {
  const [rows, setRows] = useState<Row[]>([ROW_A, ROW_B])
  const externalRef = useRef<InputNode | null>(null)
  const inputRefs = useRef<Map<string, InputNode>>(new Map())
  const pendingInputFocus = useRef<string | null>(null)
  // Mirrors DataGrid's #3262 reorder recovery: when a focused TextInput row
  // survives a reorder at a new index, arm a short window so Android's
  // involuntary ViewGroup-detach blur restores focus once native focus settles,
  // without stealing focus if the user moved to the external field.
  const restoreOnReorder = useRef(false)
  const focusedRow = useRef<{ id: string; index: number } | null>(null)
  const pendingReorderFocus = useRef<{
    id: string
    expiry: ReturnType<typeof setTimeout>
  } | null>(null)
  const reorderRefocusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearReorderFocus = useCallback(() => {
    if (pendingReorderFocus.current) {
      clearTimeout(pendingReorderFocus.current.expiry)
      pendingReorderFocus.current = null
    }
    if (reorderRefocusTimer.current) {
      clearTimeout(reorderRefocusTimer.current)
      reorderRefocusTimer.current = null
    }
  }, [])

  useEffect(() => clearReorderFocus, [clearReorderFocus])

  useEffect(() => {
    const target = pendingInputFocus.current
    if (target) {
      pendingInputFocus.current = null
      clearReorderFocus()
      if (target === 'external') externalRef.current?.focus?.()
      else inputRefs.current.get(target)?.focus?.()
      return
    }
    const tracked = focusedRow.current
    if (!restoreOnReorder.current || !tracked) return
    const nextIndex = rows.findIndex((row) => row.id === tracked.id)
    if (nextIndex !== -1 && nextIndex !== tracked.index) {
      focusedRow.current = { id: tracked.id, index: nextIndex }
      clearReorderFocus()
      const id = tracked.id
      const expiry = setTimeout(() => {
        if (pendingReorderFocus.current?.expiry === expiry) {
          pendingReorderFocus.current = null
        }
      }, 400)
      pendingReorderFocus.current = { id, expiry }
    }
  })

  useEffect(() => {
    let cancelled = false
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms)
      })
    const activeInputId = () => {
      if (externalRef.current?.isFocused?.()) return 'external'
      for (const [id, node] of inputRefs.current.entries()) {
        if (node.isFocused?.()) return id
      }
      return 'none'
    }
    const focusInput = (id: string) => {
      if (id === 'external') externalRef.current?.focus?.()
      else inputRefs.current.get(id)?.focus?.()
    }

    async function run() {
      await wait(1200)
      if (cancelled) return

      const scenarios: Array<{
        step: string
        initial: Row[]
        startFocus: string
        next: Row[]
        fallbackFocus: string | null
        recoverOnReorder?: boolean
      }> = [
        {
          step: 'insert-before-focus',
          initial: [ROW_A, ROW_B],
          startFocus: 'b',
          next: [ROW_Z, ROW_A, ROW_B],
          fallbackFocus: null,
        },
        {
          step: 'reorder-other-moves',
          initial: [ROW_A, ROW_B, ROW_C],
          startFocus: 'b',
          next: [ROW_C, ROW_A, ROW_B],
          fallbackFocus: null,
        },
        {
          step: 'reorder-focused-moves-before',
          initial: [ROW_A, ROW_B, ROW_C],
          startFocus: 'b',
          next: [ROW_B, ROW_C, ROW_A],
          fallbackFocus: null,
        },
        {
          step: 'reorder-focused-moves-after',
          initial: [ROW_A, ROW_B, ROW_C],
          startFocus: 'b',
          next: [ROW_B, ROW_C, ROW_A],
          fallbackFocus: null,
          recoverOnReorder: true,
        },
        {
          step: 'reorder-while-elsewhere',
          initial: [ROW_A, ROW_B, ROW_C],
          startFocus: 'external',
          next: [ROW_B, ROW_C, ROW_A],
          fallbackFocus: null,
          recoverOnReorder: true,
        },
        {
          step: 'remove-focused-before',
          initial: [ROW_A, ROW_B, ROW_C],
          startFocus: 'b',
          next: [ROW_A, ROW_C],
          fallbackFocus: null,
        },
        {
          step: 'remove-focused-after',
          initial: [ROW_A, ROW_B, ROW_C],
          startFocus: 'b',
          next: [ROW_A, ROW_C],
          fallbackFocus: 'c',
        },
        {
          step: 'empty-before',
          initial: [ROW_A, ROW_B],
          startFocus: 'a',
          next: [],
          fallbackFocus: null,
        },
        {
          step: 'empty-after',
          initial: [ROW_A, ROW_B],
          startFocus: 'a',
          next: [],
          fallbackFocus: 'external',
        },
        {
          step: 'replace-while-elsewhere',
          initial: [ROW_A, ROW_B],
          startFocus: 'external',
          next: [ROW_D],
          fallbackFocus: null,
        },
      ]

      for (const scenario of scenarios) {
        if (cancelled) return
        restoreOnReorder.current = false
        focusedRow.current = null
        clearReorderFocus()
        setRows(scenario.initial)
        await wait(500)
        if (cancelled) return
        focusInput(scenario.startFocus)
        await wait(700)
        if (cancelled) return
        const before = activeInputId()
        restoreOnReorder.current = Boolean(scenario.recoverOnReorder)
        if (scenario.fallbackFocus) pendingInputFocus.current = scenario.fallbackFocus
        setRows(scenario.next)
        await wait(700)
        if (cancelled) return
        const after = activeInputId()
        console.info(
          `[hozo-live-focus-input] ${JSON.stringify({ step: scenario.step, before, after })}`,
        )
      }
      if (!cancelled) console.info('[hozo-live-focus-input] done')
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [clearReorderFocus])

  return (
    <View className="flex-1 gap-3 bg-white p-6 pt-16">
      <Text className="text-xl font-bold">Live input focus probe</Text>
      <TextInput
        ref={(node) => {
          externalRef.current = node
        }}
        className="rounded border border-slate-400 p-2"
        accessibilityLabel="External filter"
        value="filter"
        onFocus={() => {
          focusedRow.current = null
        }}
      />
      {rows.map((row, index) => (
        <View key={row.id}>
          <TextInput
            ref={(node) => {
              if (node) inputRefs.current.set(row.id, node)
              else inputRefs.current.delete(row.id)
            }}
            className="rounded border border-slate-300 p-2"
            accessibilityLabel={`Edit ${row.label}`}
            value={row.label}
            onFocus={() => {
              focusedRow.current = { id: row.id, index }
            }}
            onBlur={() => {
              if (pendingReorderFocus.current?.id === row.id) {
                clearReorderFocus()
                const id = row.id
                reorderRefocusTimer.current = setTimeout(() => {
                  reorderRefocusTimer.current = null
                  inputRefs.current.get(id)?.focus?.()
                }, 0)
                return
              }
              if (focusedRow.current?.id === row.id) focusedRow.current = null
            }}
          />
        </View>
      ))}
    </View>
  )
}

function TalkBackFocusProbe() {
  const [rows, setRows] = useState<Row[]>([ROW_A, ROW_B, ROW_C])
  const [status, setStatus] = useState('')
  const refreshRef = useRef<HostNode | null>(null)
  const itemRefs = useRef<Map<string, HostNode>>(new Map())
  const pendingTalkBackFocus = useRef<string | null>(null)

  useEffect(() => {
    const target = pendingTalkBackFocus.current
    if (!target) return
    pendingTalkBackFocus.current = null
    if (target === 'refresh') moveTalkBackFocus(refreshRef.current)
    else moveTalkBackFocus(itemRefs.current.get(target) ?? null)
  })

  useEffect(() => {
    let cancelled = false
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms)
      })

    async function run() {
      // Wait for TalkBack's initial screen announcement to finish.
      await wait(4000)
      if (cancelled) return

      const steps: Array<{ name: string; action: () => void }> = [
        {
          name: 'focus-b-initial',
          action: () => moveTalkBackFocus(itemRefs.current.get('b') ?? null),
        },
        {
          name: 'insert-before-focus',
          action: () => setRows([ROW_Z, ROW_A, ROW_B, ROW_C]),
        },
        {
          name: 'reorder-focused-moves',
          action: () => setRows([ROW_B, ROW_C, ROW_Z, ROW_A]),
        },
        {
          name: 'remove-focused-before',
          action: () => setRows([ROW_C, ROW_Z, ROW_A]),
        },
        {
          name: 'reset-focus-b',
          action: () => {
            pendingTalkBackFocus.current = 'b'
            setRows([ROW_A, ROW_B, ROW_C])
          },
        },
        {
          name: 'remove-focused-after',
          action: () => {
            pendingTalkBackFocus.current = 'c'
            setRows([ROW_A, ROW_C])
          },
        },
        {
          name: 'empty-after',
          action: () => {
            pendingTalkBackFocus.current = 'refresh'
            setRows([])
          },
        },
        {
          name: 'replace-while-elsewhere',
          action: () => {
            setRows([ROW_D])
            setStatus('1 item')
          },
        },
      ]

      for (const step of steps) {
        if (cancelled) return
        console.info(`[hozo-live-focus-tb] ${step.name}`)
        step.action()
        await wait(3000)
      }
      if (!cancelled) console.info('[hozo-live-focus-tb] done')
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [clearReorderFocus])

  return (
    <View className="flex-1 gap-3 bg-white p-6 pt-16">
      <Text className="text-xl font-bold">Live TalkBack focus probe</Text>
      <Pressable
        ref={(node) => {
          refreshRef.current = node as HostNode | null
        }}
        className="rounded border border-slate-400 p-3"
        accessibilityRole="button"
        accessibilityLabel="Refresh list"
        onPress={() => {}}
      >
        <Text>Refresh list</Text>
      </Pressable>
      <View accessibilityLiveRegion="polite">
        <Text>{status}</Text>
      </View>
      {rows.map((row) => (
        <Pressable
          key={row.id}
          ref={(node) => {
            if (node) itemRefs.current.set(row.id, node as HostNode)
            else itemRefs.current.delete(row.id)
          }}
          className="rounded border border-slate-300 p-3"
          accessibilityRole="button"
          accessibilityLabel={row.label}
          onPress={() => {}}
        >
          <Text>{row.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

export default function LiveFocusProbe({ mode }: { mode: 'input' | 'talkback' }) {
  return mode === 'input' ? <InputFocusProbe /> : <TalkBackFocusProbe />
}
