/**
 * Slides shown one at a time, on React Native (#2657).
 *
 * A horizontal `ScrollView` that pages, so a finger swipes between slides as
 * it does in every phone's photo viewer, with previous and next for a reader
 * and for anyone who cannot swipe. The slides that are not current are
 * hidden from the accessibility tree: otherwise TalkBack and VoiceOver walk
 * into the off-screen ones and read content nobody can see. The position
 * between the buttons is a polite live region, so pressing next on Android
 * reads "Slide 2 of 5"; iOS has no live regions and is told directly.
 *
 * No auto-rotation, for the reason the Web half gives.
 */

import { useHozoI18n, useHozoMessage } from '@hozo/behaviors'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { Children, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { carouselIndex } from './carousel-rules.ts'
import { iconText, labelText } from './label-text.native.tsx'
import { type InteractionState, Pressable } from './pressable.native.tsx'
import {
  nonControlSlotConstants as nonControlSlotFacts,
  type PaginationSlotFacts,
  paginationSlotConstants,
} from './slot-facts.native.ts'
import { splitTextStyle } from './text-style.native.ts'

type Style = StyleProp<ViewStyle | TextStyle>
type ControlState = InteractionState & PaginationSlotFacts

export interface HozoCarouselProps {
  children?: ReactNode
  /**
   * Required as on the Web. Android and iOS have no landmark to name, so
   * here it is not drawn or read; it keeps one set of props for both.
   */
  accessibilityLabel: string
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  previousIcon?: ReactNode
  nextIcon?: ReactNode
  /** The same class props the Web half takes, resolved at runtime here. */
  className?: string
  controlsClassName?: string
  controlClassName?: string
  positionClassName?: string
  slideClassName?: string
  picker?: boolean
  pickerClassName?: string
  pickerItemClassName?: string
  currentPickerItemClassName?: string
  /** After the class list, as every pattern's `*Style` prop is. */
  style?: Style
  testID?: string
}

export function HozoCarousel({
  children,
  index,
  defaultIndex,
  onIndexChange,
  previousIcon,
  nextIcon,
  className,
  controlsClassName,
  controlClassName,
  positionClassName,
  slideClassName,
  picker = false,
  pickerClassName,
  pickerItemClassName,
  currentPickerItemClassName,
  style,
  testID,
}: HozoCarouselProps) {
  const message = useHozoMessage()
  const { dir } = useHozoI18n()
  const slides = Children.toArray(children)
  const count = slides.length
  const [uncontrolled, setUncontrolled] = useState(defaultIndex ?? 0)
  const current = carouselIndex(index ?? uncontrolled, count)
  const [width, setWidth] = useState(0)
  const scroller = useRef<ScrollViewInstance>(null)
  // Whether the last change came from the buttons, which is when a reader
  // needs telling; a swipe is seen, and VoiceOver reads its own page count.
  const pressed = useRef(false)

  const change = useCallback(
    (next: number) => {
      const target = carouselIndex(next, count)
      if (target === current) return
      if (index === undefined) setUncontrolled(target)
      onIndexChange?.(target)
    },
    [count, current, index, onIndexChange],
  )
  const position = message('hozo.carousel.position', { index: current + 1, count })

  // Keep the scroll where the index is, whoever moved it.
  useEffect(() => {
    if (width) scroller.current?.scrollTo({ x: current * width, animated: true })
  }, [current, width])
  useEffect(() => {
    if (!pressed.current) return
    pressed.current = false
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(position)
  }, [position])

  const [rootBox, rootText] = splitTextStyle([
    hozoClasses(className, nonControlSlotFacts),
    hozoAuthoredStyle(style),
  ])
  const [rowBox] = splitTextStyle([hozoClasses(controlsClassName, nonControlSlotFacts)])
  const [positionBox, positionText] = splitTextStyle([
    hozoClasses(positionClassName, nonControlSlotFacts),
  ])
  const [slideBox] = splitTextStyle([hozoClasses(slideClassName, nonControlSlotFacts)])
  const [pickerBox] = splitTextStyle([hozoClasses(pickerClassName, nonControlSlotFacts)])

  const control = (key: string, label: string, content: ReactNode, target: number) => {
    const disabled = target < 0 || target >= count
    const look = (interaction: InteractionState) =>
      splitTextStyle([
        hozoClasses(controlClassName, {
          ...interaction,
          ...paginationSlotConstants,
          disabled,
          enabled: !disabled,
          'aria-disabled': false,
        } satisfies ControlState),
      ])
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        style={(interaction) => look(interaction)[0]}
        onPress={() => {
          pressed.current = true
          change(target)
        }}
      >
        {(interaction) => iconText(content, [rootText, look(interaction)[1]])}
      </Pressable>
    )
  }

  return (
    <View style={rootBox} testID={testID}>
      <View style={[ROW, rowBox]}>
        {control(
          'previous',
          message('hozo.carousel.previous'),
          previousIcon ?? (dir === 'rtl' ? '›' : '‹'),
          current - 1,
        )}
        <View style={positionBox} accessibilityLiveRegion="polite" accessibilityLabel={position}>
          <Text style={[rootText, positionText]}>{count ? `${current + 1} / ${count}` : ''}</Text>
        </View>
        {control(
          'next',
          message('hozo.carousel.next'),
          nextIcon ?? (dir === 'rtl' ? '‹' : '›'),
          current + 1,
        )}
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        // A ScrollView grows by default. In a column with a height to fill, the
        // slides took all of it and pushed the picker off the bottom.
        style={SLIDES}
        showsHorizontalScrollIndicator={false}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onMomentumScrollEnd={(event) => {
          if (width) change(Math.round(event.nativeEvent.contentOffset.x / width))
        }}
      >
        {slides.map((slide, at) => {
          const hidden = at !== current
          return (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: a slide is its position; the children carry their own keys inside.
              key={at}
              style={[{ width: width || undefined }, slideBox]}
              accessibilityElementsHidden={hidden}
              importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
            >
              {labelText(slide, rootText)}
            </View>
          )
        })}
      </ScrollView>
      {picker && count > 1 ? (
        <View style={[ROW, pickerBox]}>
          {slides.map((_, at) => {
            const isCurrent = at === current
            // A Web button, never disabled; the current one is aria-current,
            // which is not aria-selected, so the class facts say neither.
            const look = (interaction: InteractionState) =>
              splitTextStyle([
                hozoClasses(pickerItemClassName, {
                  ...interaction,
                  ...paginationSlotConstants,
                  disabled: false,
                  enabled: true,
                  'aria-disabled': false,
                } satisfies ControlState),
                isCurrent && hozoClasses(currentPickerItemClassName, nonControlSlotFacts),
              ])[0]
            return (
              <Pressable
                // biome-ignore lint/suspicious/noArrayIndexKey: one button per position.
                key={at}
                accessibilityRole="button"
                accessibilityLabel={message('hozo.carousel.position', { index: at + 1, count })}
                accessibilityState={{ selected: isCurrent }}
                style={look}
                onPress={() => {
                  pressed.current = true
                  change(at)
                }}
              />
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

const SLIDES: ViewStyle = { flexGrow: 0 }
const ROW: ViewStyle = { flexDirection: 'row', alignItems: 'center' }

export { HozoCarousel as Carousel, type HozoCarouselProps as CarouselProps }
