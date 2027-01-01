/**
 * A photo / plan annotation viewer and editor for Web and React Native (#3178).
 *
 * Renders normalized (0..1) pin and rectangle overlays on top of an image and
 * synchronizes selection bidirectionally with an accessible annotations list.
 * Supports pointer-free creation, nudging, note editing, and deletion so
 * keyboard and screen-reader users have full parity across platforms.
 */

import {
  cx,
  hozoImageAnnotatorMessages,
  Image,
  Pressable,
  Section,
  Text,
  useHozoMessage,
  View,
} from '@hozo/core'
import { useEffect, useRef, useState } from 'react'
import { HozoButton } from './button.tsx'
import {
  clampPoint,
  clampRect,
  formatAnnotationPosition,
  type ImageAnnotation,
  type ImageAnnotationTone,
  nudgeAnnotation,
  pixelToNormalized,
  placeAnnotation,
  resizeAnnotation,
} from './image-annotator-model.ts'
import { HozoInput } from './input.tsx'
import { HozoBadge } from './status.tsx'

export type {
  ImageAnnotation,
  ImageAnnotationBase,
  ImageAnnotationPin,
  ImageAnnotationRect,
  ImageAnnotationTone,
  NormalizedPoint,
  NormalizedRect,
} from './image-annotator-model.ts'
export {
  clampNormalized,
  clampPoint,
  clampRect,
  formatAnnotationPosition,
  nudgeAnnotation,
  pixelToNormalized,
  placeAnnotation,
  rectFromPoints,
  resizeAnnotation,
} from './image-annotator-model.ts'

export interface HozoImageAnnotatorProps {
  /** Image source URI (HTTP(S), local asset URI, or inline data URI). */
  src: string
  /** Alternative text describing the underlying image or plan. */
  alt: string
  /** Controlled annotations array. Pair with `onAnnotationsChange`. */
  annotations?: readonly ImageAnnotation[]
  /** Initial annotations when uncontrolled. */
  defaultAnnotations?: readonly ImageAnnotation[]
  /** Called whenever annotations are added, moved, edited, or removed. */
  onAnnotationsChange?: (annotations: ImageAnnotation[]) => void
  /** Controlled selected annotation id. */
  selectedId?: string | null
  /** Initial selected annotation id when uncontrolled. */
  defaultSelectedId?: string | null
  /** Called when selection changes from either the canvas overlay or the list. */
  onSelectAnnotation?: (annotation: ImageAnnotation | null) => void
  /** Optional heading shown in the annotator header. */
  title?: string
  /**
   * The image's own width / height. Defaults to `16 / 9`.
   *
   * An image of another shape is stretched to it, so that a marker stays on the
   * same part of the picture on every platform.
   */
  aspectRatio?: number
  /** Disable adding, moving, editing, and deleting annotations. */
  readOnly?: boolean
  /** Accessible name for the annotator region. Defaults to `title` or `alt`. */
  accessibilityLabel?: string
  /** Extra classes applied to the outer frame. */
  className?: string
}

const FRAME =
  'flex w-full flex-col overflow-hidden rounded-hozo-surface border border-hozo-border bg-hozo-surface text-sm text-hozo-text-body shadow-hozo-surface'
const HEADER =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const HEADER_LEFT = 'flex min-w-0 max-w-full flex-row flex-wrap items-center gap-2'
const HEADER_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'
const CONTROLS = 'flex max-w-full flex-row flex-wrap items-center gap-2'

const CANVAS_WRAP =
  'relative w-full overflow-hidden border-b border-hozo-border bg-hozo-surface-sunken'
// Said, because the platforms' defaults differ: the Web stretches and React
// Native crops, which would put a marker on another part of the picture.
const CANVAS_IMG = 'h-full w-full object-fill'

const CANVAS_PRESS = 'absolute inset-0 cursor-crosshair'

// Over the selected marker, and the same size. `touch-none`: a finger that starts
// here drags, and does not scroll the page. Elsewhere on the image it still scrolls.
const GRIP = 'absolute cursor-move web:touch-none'
const PIN_GRIP = '-ml-4 -mt-4 size-8'
const RECT_GRIP = 'min-h-8 min-w-8'
const RECT_CORNER = 'absolute min-h-8 min-w-8'
const CORNER_GRIP =
  'absolute right-0 bottom-0 flex flex-col size-8 items-end justify-end p-1 cursor-nwse-resize web:touch-none'
const CORNER_MARK =
  'size-3 rounded-hozo-inset border-2 border-hozo-surface bg-hozo-focus web:forced-colors:bg-[CanvasText]'

/** How far a press may slip, in pixels, and still be a press. */
const DRAG_FROM = 4

const PIN_ACCENT =
  'absolute -ml-4 -mt-4 inline-flex flex-row size-8 items-center justify-center rounded-full border-2 border-hozo-surface bg-hozo-accent text-xs font-semibold text-hozo-on-accent cursor-pointer hover:bg-hozo-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border'
const PIN_DANGER =
  'absolute -ml-4 -mt-4 inline-flex flex-row size-8 items-center justify-center rounded-full border-2 border-hozo-surface bg-hozo-danger text-xs font-semibold text-hozo-on-danger cursor-pointer hover:bg-hozo-danger-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border'
const PIN_NEUTRAL =
  'absolute -ml-4 -mt-4 inline-flex flex-row size-8 items-center justify-center rounded-full border-2 border-hozo-border-strong bg-hozo-surface text-xs font-semibold text-hozo-text cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const PIN_SELECTED = 'outline-2 outline-offset-2 outline-hozo-focus'

const RECT_ACCENT =
  'absolute flex flex-row min-h-8 min-w-8 items-start justify-start rounded-hozo-inset border-2 border-hozo-accent bg-hozo-accent-subtle/40 p-1 cursor-pointer hover:bg-hozo-accent-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const RECT_DANGER =
  'absolute flex flex-row min-h-8 min-w-8 items-start justify-start rounded-hozo-inset border-2 border-hozo-danger bg-hozo-danger-subtle/40 p-1 cursor-pointer hover:bg-hozo-danger-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const RECT_NEUTRAL =
  'absolute flex flex-row min-h-8 min-w-8 items-start justify-start rounded-hozo-inset border-2 border-hozo-border-strong bg-hozo-surface/40 p-1 cursor-pointer hover:bg-hozo-surface-hover/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const RECT_TAG =
  'rounded-hozo-inset bg-hozo-surface px-2 py-1 text-xs font-semibold text-hozo-text border border-hozo-border'

const LIST_SECTION = 'flex flex-col gap-2 p-3'
const LIST_HEADING = 'text-xs font-semibold text-hozo-text-muted'
const LIST_ITEM =
  'flex min-h-10 flex-row flex-wrap items-center justify-between gap-2 rounded-hozo-control border border-hozo-border bg-hozo-surface px-3 py-2 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const LIST_ITEM_SELECTED =
  'flex min-h-10 flex-row flex-wrap items-center justify-between gap-2 rounded-hozo-control border border-hozo-accent bg-hozo-accent-subtle px-3 py-2 text-start cursor-pointer hover:bg-hozo-accent-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const LIST_ITEM_BODY = 'flex min-w-0 flex-1 flex-col gap-1'
const LIST_ITEM_TITLE = 'text-sm font-semibold text-hozo-text'
const LIST_ITEM_META = 'font-mono text-xs text-hozo-text-muted'
const LIST_ITEM_NOTE = 'text-xs text-hozo-text-body'

const INSPECTOR = 'flex flex-col gap-2 border-t border-hozo-border bg-hozo-surface-sunken px-3 py-3'
const INSPECTOR_ROW = 'flex flex-row flex-wrap items-center gap-2'
const EMPTY = 'px-4 py-4 text-center text-sm text-hozo-text-muted'

/** Where an annotation is drawn. */
function placement(annotation: ImageAnnotation) {
  const percent = (value: number) => `${Math.round(value * 10000) / 100}%` as const
  if (annotation.kind === 'pin') {
    const { x, y } = clampPoint(annotation.x, annotation.y)
    return { left: percent(x), top: percent(y) }
  }
  const { x, y, width, height } = clampRect(annotation)
  return { left: percent(x), top: percent(y), width: percent(width), height: percent(height) }
}

type Focusable = { focus?: () => void }

function toneToBadge(tone: ImageAnnotationTone = 'accent'): 'accent' | 'danger' | 'neutral' {
  return tone
}

/** The next name such as `Pin 3` that no annotation has. */
function nextName(items: readonly ImageAnnotation[], name: (number: number) => string) {
  let number = items.length + 1
  while (items.some((item) => item.label === name(number))) number++
  return { number, label: name(number) }
}

export function HozoImageAnnotator({
  src,
  alt,
  annotations: controlledAnnotations,
  defaultAnnotations = [],
  onAnnotationsChange,
  selectedId: controlledSelectedId,
  defaultSelectedId = null,
  onSelectAnnotation,
  title,
  aspectRatio = 16 / 9,
  readOnly = false,
  accessibilityLabel,
  className,
}: HozoImageAnnotatorProps) {
  const say = useHozoMessage(hozoImageAnnotatorMessages)
  const [uncontrolledAnnotations, setUncontrolledAnnotations] = useState<ImageAnnotation[]>([
    ...defaultAnnotations,
  ])
  const items = controlledAnnotations ?? uncontrolledAnnotations

  const [uncontrolledSelectedId, setUncontrolledSelectedId] = useState<string | null>(
    defaultSelectedId,
  )
  const activeSelectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : uncontrolledSelectedId

  const [announcement, setAnnouncement] = useState('')
  const canvas = useRef({ width: 0, height: 0 })
  // Where a dragged annotation is until it is let go. The caller hears once, then.
  const [dragged, setDragged] = useState<ImageAnnotation | null>(null)
  const grab = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  // Removing the selected annotation unmounts the inspector and its Remove
  // button; return keyboard focus to a neighbour in the list, or Add pin.
  const listButtons = useRef<Map<string, Focusable>>(new Map())
  const addPinButton = useRef<Focusable | null>(null)
  const pendingFocus = useRef<{ kind: 'item'; id: string } | { kind: 'add' } | null>(null)

  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    if (target.kind === 'item') {
      const button = listButtons.current.get(target.id)
      if (button) {
        button.focus?.()
        return
      }
    }
    addPinButton.current?.focus?.()
  })

  const updateItems = (next: ImageAnnotation[], message: string) => {
    if (controlledAnnotations === undefined) setUncontrolledAnnotations(next)
    onAnnotationsChange?.(next)
    setAnnouncement(message)
  }

  const select = (annotation: ImageAnnotation | null) => {
    if (controlledSelectedId === undefined) setUncontrolledSelectedId(annotation?.id ?? null)
    onSelectAnnotation?.(annotation)
  }

  const selectItem = (annotation: ImageAnnotation | null) => {
    select(annotation)
    if (annotation) {
      setAnnouncement(
        say('hozo.imageAnnotator.selected', {
          label: annotation.label,
          position: formatAnnotationPosition(annotation, say),
        }),
      )
    }
  }

  const addPin = () => {
    if (readOnly) return
    const { number: index, label } = nextName(items, (number) =>
      say('hozo.imageAnnotator.pinName', { number }),
    )
    const offset = ((index - 1) % 5) * 0.08
    const point = clampPoint(0.25 + offset, 0.3 + offset)
    const created: ImageAnnotation = {
      id: `pin-${Date.now()}-${index}`,
      kind: 'pin',
      x: point.x,
      y: point.y,
      label,
      tone: 'accent',
    }
    updateItems(
      [...items, created],
      say('hozo.imageAnnotator.added', {
        label: created.label,
        position: formatAnnotationPosition(created, say),
      }),
    )
    select(created)
  }

  const addRect = () => {
    if (readOnly) return
    const { number: index, label } = nextName(items, (number) =>
      say('hozo.imageAnnotator.regionName', { number }),
    )
    const offset = ((index - 1) % 4) * 0.06
    const rect = clampRect({ x: 0.2 + offset, y: 0.2 + offset, width: 0.24, height: 0.22 })
    const created: ImageAnnotation = {
      id: `rect-${Date.now()}-${index}`,
      kind: 'rect',
      ...rect,
      label,
      tone: 'accent',
    }
    updateItems(
      [...items, created],
      say('hozo.imageAnnotator.added', {
        label: created.label,
        position: formatAnnotationPosition(created, say),
      }),
    )
    select(created)
  }

  const selected = items.find((item) => item.id === activeSelectedId) ?? null

  const replaceSelected = (
    changed: ImageAnnotation,
    message: 'hozo.imageAnnotator.moved' | 'hozo.imageAnnotator.resized',
  ) => {
    const next = items.map((item) => (item.id === changed.id ? changed : item))
    updateItems(
      next,
      say(message, { label: changed.label, position: formatAnnotationPosition(changed, say) }),
    )
  }

  const nudgeSelected = (dx: number, dy: number) => {
    if (!selected || readOnly) return
    replaceSelected(nudgeAnnotation(selected, dx, dy), 'hozo.imageAnnotator.moved')
  }

  const resizeSelected = (dWidth: number, dHeight: number) => {
    if (selected?.kind !== 'rect' || readOnly) return
    replaceSelected(resizeAnnotation(selected, dWidth, dHeight), 'hozo.imageAnnotator.resized')
  }

  type Touch = { nativeEvent: { pageX: number; pageY: number } }
  /** The responder props that let a pointer change `from`, by how far it went across the image. */
  const dragProps = (
    from: ImageAnnotation,
    change: (dx: number, dy: number) => ImageAnnotation,
    message: 'hozo.imageAnnotator.moved' | 'hozo.imageAnnotator.resized',
    onPress?: () => void,
  ) => {
    // By the page and not the element, which moves with the pointer.
    const changed = ({ nativeEvent: { pageX, pageY } }: Touch) => {
      const start = grab.current
      const { width, height } = canvas.current
      if (!start || width <= 0 || height <= 0) return null
      const dx = pageX - start.x
      const dy = pageY - start.y
      start.moved ||= Math.hypot(dx, dy) >= DRAG_FROM
      return start.moved ? change(dx / width, dy / height) : null
    }
    const end = () => {
      grab.current = null
      setDragged(null)
    }
    return {
      onStartShouldSetResponder: () => true,
      onResponderGrant: ({ nativeEvent: { pageX, pageY } }: Touch) => {
        grab.current = { x: pageX, y: pageY, moved: false }
        // To React Native: a native scroll view around this one does not take it either.
        return true
      },
      onResponderTerminationRequest: () => false,
      onResponderMove: (event: Touch) => {
        const next = changed(event)
        if (next) setDragged(next)
      },
      onResponderRelease: (event: Touch) => {
        const next = changed(event)
        end()
        if (!next) onPress?.()
        else if (JSON.stringify(next) !== JSON.stringify(from)) replaceSelected(next, message)
      },
      onResponderTerminate: end,
    }
  }

  const updateSelectedNote = (note: string) => {
    if (!selected || readOnly) return
    const next = items.map((item) => (item.id === selected.id ? { ...item, note } : item))
    updateItems(next, say('hozo.imageAnnotator.noteUpdated', { label: selected.label }))
  }

  const deleteSelected = () => {
    if (!selected || readOnly) return
    const removed = selected
    const removedIndex = items.findIndex((item) => item.id === removed.id)
    const next = items.filter((item) => item.id !== removed.id)
    const fallback = next[Math.min(Math.max(0, removedIndex), next.length - 1)]
    pendingFocus.current = fallback ? { kind: 'item', id: fallback.id } : { kind: 'add' }
    updateItems(next, say('hozo.imageAnnotator.removed', { label: removed.label }))
    select(null)
  }

  const label =
    accessibilityLabel ?? (title ? say('hozo.imageAnnotator.labelNamed', { title }) : alt)

  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={HEADER}>
        <View className={HEADER_LEFT}>
          {title ? <Text className={HEADER_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {say(
              items.length === 1
                ? 'hozo.imageAnnotator.oneAnnotation'
                : 'hozo.imageAnnotator.annotations',
              { count: items.length },
            )}
          </HozoBadge>
        </View>
        {!readOnly ? (
          <View className={CONTROLS}>
            <HozoButton
              ref={(node) => {
                addPinButton.current = node
              }}
              size="sm"
              tone="neutral"
              onPress={addPin}
            >
              {say('hozo.imageAnnotator.addPin')}
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={addRect}>
              {say('hozo.imageAnnotator.addRegion')}
            </HozoButton>
          </View>
        ) : null}
      </View>

      <View className={CANVAS_WRAP} style={{ aspectRatio }}>
        <Image src={src} alt={alt} className={CANVAS_IMG} />
        {selected && !readOnly ? (
          // A View that takes the touch, not a Pressable: this is for a pointer only.
          // A keyboard and a screen reader have the buttons below, which say where
          // the annotation goes, and have nothing to stop at here.
          <View
            className={CANVAS_PRESS}
            onLayout={(event) => {
              canvas.current = event.nativeEvent.layout
            }}
            onStartShouldSetResponder={() => true}
            onResponderRelease={({ nativeEvent: { locationX, locationY } }) => {
              const { width, height } = canvas.current
              const point = pixelToNormalized(locationX, locationY, width, height)
              replaceSelected(placeAnnotation(selected, point), 'hozo.imageAnnotator.moved')
            }}
          />
        ) : null}
        {items.flatMap((item, index) => {
          const isSelected = item.id === activeSelectedId
          const posStyle = placement(dragged?.id === item.id ? dragged : item)
          const tone = item.tone ?? 'accent'
          // After its own marker and under the later ones, which stay in reach.
          const grip =
            isSelected && !readOnly ? (
              <View
                key={`${item.id}-grip`}
                className={cx(GRIP, item.kind === 'pin' ? PIN_GRIP : RECT_GRIP)}
                style={posStyle}
                {...dragProps(
                  item,
                  (dx, dy) => nudgeAnnotation(item, dx, dy),
                  'hozo.imageAnnotator.moved',
                  () => selectItem(null),
                )}
              />
            ) : null
          const markerLabel = say('hozo.imageAnnotator.marker', {
            label: item.label,
            position: formatAnnotationPosition(item, say),
          })

          if (item.kind === 'pin') {
            if (tone === 'danger') {
              return [
                <Pressable
                  key={item.id}
                  className={cx(PIN_DANGER, isSelected && PIN_SELECTED)}
                  style={posStyle}
                  accessibilityRole="button"
                  accessibilityLabel={markerLabel}
                  aria-pressed={isSelected}
                  onPress={() => selectItem(isSelected ? null : item)}
                >
                  <Text>{String(index + 1)}</Text>
                </Pressable>,
                grip,
              ]
            }
            if (tone === 'neutral') {
              return [
                <Pressable
                  key={item.id}
                  className={cx(PIN_NEUTRAL, isSelected && PIN_SELECTED)}
                  style={posStyle}
                  accessibilityRole="button"
                  accessibilityLabel={markerLabel}
                  aria-pressed={isSelected}
                  onPress={() => selectItem(isSelected ? null : item)}
                >
                  <Text>{String(index + 1)}</Text>
                </Pressable>,
                grip,
              ]
            }
            return [
              <Pressable
                key={item.id}
                className={cx(PIN_ACCENT, isSelected && PIN_SELECTED)}
                style={posStyle}
                accessibilityRole="button"
                accessibilityLabel={markerLabel}
                aria-pressed={isSelected}
                onPress={() => selectItem(isSelected ? null : item)}
              >
                <Text>{String(index + 1)}</Text>
              </Pressable>,
              grip,
            ]
          }

          if (tone === 'danger') {
            return [
              <Pressable
                key={item.id}
                className={cx(RECT_DANGER, isSelected && PIN_SELECTED)}
                style={posStyle}
                accessibilityRole="button"
                accessibilityLabel={markerLabel}
                aria-pressed={isSelected}
                onPress={() => selectItem(isSelected ? null : item)}
              >
                <Text className={RECT_TAG}>{String(index + 1)}</Text>
              </Pressable>,
              grip,
            ]
          }
          if (tone === 'neutral') {
            return [
              <Pressable
                key={item.id}
                className={cx(RECT_NEUTRAL, isSelected && PIN_SELECTED)}
                style={posStyle}
                accessibilityRole="button"
                accessibilityLabel={markerLabel}
                aria-pressed={isSelected}
                onPress={() => selectItem(isSelected ? null : item)}
              >
                <Text className={RECT_TAG}>{String(index + 1)}</Text>
              </Pressable>,
              grip,
            ]
          }
          return [
            <Pressable
              key={item.id}
              className={cx(RECT_ACCENT, isSelected && PIN_SELECTED)}
              style={posStyle}
              accessibilityRole="button"
              accessibilityLabel={markerLabel}
              aria-pressed={isSelected}
              onPress={() => selectItem(isSelected ? null : item)}
            >
              <Text className={RECT_TAG}>{String(index + 1)}</Text>
            </Pressable>,
            grip,
          ]
        })}
        {selected?.kind === 'rect' && !readOnly ? (
          <View
            className={RECT_CORNER}
            style={placement(dragged ?? selected)}
            pointerEvents="box-none"
          >
            <View
              className={CORNER_GRIP}
              {...dragProps(
                selected,
                (dx, dy) => resizeAnnotation(selected, dx, dy),
                'hozo.imageAnnotator.resized',
              )}
            >
              <View className={CORNER_MARK} />
            </View>
          </View>
        ) : null}
      </View>

      <View className={LIST_SECTION}>
        <Text className={LIST_HEADING}>{say('hozo.imageAnnotator.listHeading')}</Text>
        {items.length === 0 ? (
          <Text className={EMPTY}>{say('hozo.imageAnnotator.empty')}</Text>
        ) : (
          items.map((item, index) => {
            const isSelected = item.id === activeSelectedId
            const pos = formatAnnotationPosition(item, say)
            const kind = say(
              item.kind === 'pin'
                ? 'hozo.imageAnnotator.kindPin'
                : 'hozo.imageAnnotator.kindRegion',
            )
            const itemRef = (node: Focusable | null) => {
              if (node) listButtons.current.set(item.id, node)
              else listButtons.current.delete(item.id)
            }
            return isSelected ? (
              <Pressable
                key={item.id}
                ref={itemRef}
                className={LIST_ITEM_SELECTED}
                accessibilityRole="button"
                aria-pressed={true}
                onPress={() => selectItem(null)}
              >
                <View className={LIST_ITEM_BODY}>
                  <Text className={LIST_ITEM_TITLE}>{`${index + 1}. ${item.label}`}</Text>
                  <Text className={LIST_ITEM_META}>{pos}</Text>
                  {item.note ? <Text className={LIST_ITEM_NOTE}>{item.note}</Text> : null}
                </View>
                <HozoBadge tone={toneToBadge(item.tone)}>{kind}</HozoBadge>
              </Pressable>
            ) : (
              <Pressable
                key={item.id}
                ref={itemRef}
                className={LIST_ITEM}
                accessibilityRole="button"
                aria-pressed={false}
                onPress={() => selectItem(item)}
              >
                <View className={LIST_ITEM_BODY}>
                  <Text className={LIST_ITEM_TITLE}>{`${index + 1}. ${item.label}`}</Text>
                  <Text className={LIST_ITEM_META}>{pos}</Text>
                  {item.note ? <Text className={LIST_ITEM_NOTE}>{item.note}</Text> : null}
                </View>
                <HozoBadge tone={toneToBadge(item.tone)}>{kind}</HozoBadge>
              </Pressable>
            )
          })
        )}
      </View>

      {selected && !readOnly ? (
        <View className={INSPECTOR}>
          <Text className={LIST_HEADING}>
            {say('hozo.imageAnnotator.editing', { label: selected.label })}
          </Text>
          <HozoInput
            value={selected.note ?? ''}
            onChangeText={updateSelectedNote}
            accessibilityLabel={say('hozo.imageAnnotator.note', { label: selected.label })}
            placeholder={say('hozo.imageAnnotator.notePlaceholder')}
          />
          <Text className={LIST_ITEM_NOTE}>
            {say(
              selected.kind === 'rect'
                ? 'hozo.imageAnnotator.placeRegionHint'
                : 'hozo.imageAnnotator.placeHint',
            )}
          </Text>
          <View className={INSPECTOR_ROW}>
            <HozoButton size="sm" tone="neutral" onPress={() => nudgeSelected(-0.05, 0)}>
              {say('hozo.imageAnnotator.moveLeft')}
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={() => nudgeSelected(0.05, 0)}>
              {say('hozo.imageAnnotator.moveRight')}
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={() => nudgeSelected(0, -0.05)}>
              {say('hozo.imageAnnotator.moveUp')}
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={() => nudgeSelected(0, 0.05)}>
              {say('hozo.imageAnnotator.moveDown')}
            </HozoButton>
            {selected.kind === 'rect' ? (
              <>
                <HozoButton size="sm" tone="neutral" onPress={() => resizeSelected(0.05, 0)}>
                  {say('hozo.imageAnnotator.wider')}
                </HozoButton>
                <HozoButton size="sm" tone="neutral" onPress={() => resizeSelected(-0.05, 0)}>
                  {say('hozo.imageAnnotator.narrower')}
                </HozoButton>
                <HozoButton size="sm" tone="neutral" onPress={() => resizeSelected(0, 0.05)}>
                  {say('hozo.imageAnnotator.taller')}
                </HozoButton>
                <HozoButton size="sm" tone="neutral" onPress={() => resizeSelected(0, -0.05)}>
                  {say('hozo.imageAnnotator.shorter')}
                </HozoButton>
              </>
            ) : null}
            <HozoButton size="sm" tone="danger" onPress={deleteSelected}>
              {say('hozo.imageAnnotator.remove')}
            </HozoButton>
          </View>
        </View>
      ) : null}

      {/* Always here: a reader watches it for changes, and one that arrives with
          its first message in it may not be read. */}
      <View role="status" aria-live="polite">
        {announcement ? (
          <View className={INSPECTOR}>
            <Text className={LIST_ITEM_META}>{announcement}</Text>
          </View>
        ) : null}
      </View>
    </Section>
  )
}

export { HozoImageAnnotator as ImageAnnotator, type HozoImageAnnotatorProps as ImageAnnotatorProps }
