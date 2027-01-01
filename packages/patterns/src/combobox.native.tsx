import { hozoTextChildren, useHozoMessage } from '@hozo/behaviors'
import { usePressableInteraction } from '@hozo/behaviors/pressable-interaction'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { type ComponentRef, type JSX, type ReactNode, useCallback, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  type ColorValue,
  type StyleProp,
  Text,
  TextInput,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { chosenOptions, lastRemovable, toggleChosen } from './combobox-chosen.ts'
import { FloatingList, useFloats } from './combobox-float.native.tsx'
import { activeAfter, filterOptions } from './combobox-rules.ts'
import { labelText } from './label-text.native.tsx'
import { type InteractionState, Pressable } from './pressable.native.tsx'
import { PatternScrollContainer } from './scroll-container.native.tsx'
import {
  type ComboboxInputSlotFacts,
  comboboxInputSlotConstants,
  type ListOptionSlotFacts,
  listOptionSlotConstants,
  nonControlSlotConstants as nonControlSlotFacts,
} from './slot-facts.native.ts'
import { splitTextStyle } from './text-style.native.ts'

type Style = StyleProp<ViewStyle | TextStyle>
type InputState = Pick<InteractionState, 'focused' | 'focusVisible'> & ComboboxInputSlotFacts
type OptionState = Pick<InteractionState, 'hovered' | 'pressed'> & ListOptionSlotFacts

export interface HozoComboboxOption<T> {
  value: T
  label: string
  render?: ReactNode
  disabled?: boolean
}

interface Shared<T> {
  /**
   * Tailwind classes, the same prop the Web half takes.
   *
   * On a tag the compiler lowers it is gone by runtime, replaced by a
   * `StyleSheet` entry. Here it arrives as a string and is resolved through
   * the project's candidate map (#886), with the state of the element it
   * styles. Each `*Style` prop comes after its class list.
   */
  className?: string
  /** Class lists for the parts, resolved like `className`. */
  inputClassName?: string
  listClassName?: string
  optionClassName?: string
  /** What is drawn when nothing matches, resolved like `className`. */
  emptyClassName?: string
  options: readonly HozoComboboxOption<T>[]
  match?: 'starts' | 'contains'
  accessibilityLabel?: string
  placeholder?: string
  /**
   * The list open on mount, nothing active, as `Menu`'s and `Popover`'s
   * can be. For an audit that has to read the listbox rather than the field.
   */
  defaultOpen?: boolean
  /** Application validation state belongs to the editable field. */
  'aria-invalid'?: boolean | 'false' | 'true' | 'grammar' | 'spelling'
  style?: Style
  inputStyle?: Style
  listStyle?: Style
  optionStyle?: Style
  /** @internal The editable field owns focus and expanded state. */
  hozoInputStyle?: (state: InputState) => Style
  /** @internal Placeholder colour is a field prop, never a TextStyle. */
  hozoInputPlaceholderTextColor?: ColorValue
  /** @internal Popup overflow belongs to its own real scroll host. */
  hozoListScrollY?: boolean
  /** @internal Options own pointer/active facts, never the input's focus. */
  hozoOptionStyle?: (state: OptionState) => Style
  /** Drawn when nothing matches; "No results" unless given. */
  emptyMessage?: ReactNode
}

export interface HozoComboboxSingleProps<T> extends Shared<T> {
  multiple?: false
  value?: T
  onValueChange?: (value: T) => void
}

export interface HozoComboboxMultipleProps<T> extends Shared<T> {
  /**
   * Several can be chosen. The list stays open after a choice, choosing one
   * again takes it away, and what is chosen is listed before the field.
   */
  multiple: true
  value?: readonly T[]
  defaultValue?: readonly T[]
  onValueChange?: (value: T[]) => void
  /** The list of what is chosen, before the field. */
  chosenClassName?: string
  /** One chosen value, which holds its label and its remove button. */
  chosenItemClassName?: string
  removeClassName?: string
  /** Added to the option the arrow keys have moved to. */
  activeOptionClassName?: string
}

export type HozoComboboxProps<T> = HozoComboboxSingleProps<T> | HozoComboboxMultipleProps<T>

// A signature for each, for the reason `combobox.tsx` gives.
export function HozoCombobox<T>(props: HozoComboboxMultipleProps<T>): JSX.Element
export function HozoCombobox<T>(props: HozoComboboxSingleProps<T>): JSX.Element
export function HozoCombobox<T>(props: HozoComboboxProps<T>): JSX.Element
export function HozoCombobox<T>(props: HozoComboboxProps<T>) {
  const {
    className,
    inputClassName,
    listClassName,
    optionClassName,
    emptyClassName,
    options,
    match = 'starts',
    accessibilityLabel,
    placeholder,
    defaultOpen = false,
    'aria-invalid': invalid,
    style,
    inputStyle,
    listStyle,
    optionStyle,
    hozoInputStyle,
    hozoInputPlaceholderTextColor,
    hozoListScrollY,
    hozoOptionStyle,
    emptyMessage,
  } = props
  const message = useHozoMessage()
  const empty = emptyMessage === undefined ? message('hozo.combobox.empty') : emptyMessage
  const several = props.multiple === true ? props : undefined
  const [own, setOwn] = useState<readonly T[]>(several?.defaultValue ?? [])
  const chosen = several ? (several.value ?? own) : undefined
  const shown = chosen ? chosenOptions(options, chosen) : []
  const [query, setQuery] = useState(
    () =>
      (several ? undefined : options.find((option) => option.value === props.value)?.label) ?? '',
  )
  const [open, setOpen] = useState(defaultOpen)
  // Opened by touching the field, which asks what there is to choose: every
  // option until something is typed, and not only the one already in the field.
  const [whole, setWhole] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const field = useRef<ComponentRef<typeof TextInput>>(null)
  const floats = useFloats()
  const { state: inputInteraction, handlers: inputHandlers } = usePressableInteraction({
    focusVisible: 'keyboard-input',
  })

  const visible = filterOptions({
    query: whole ? '' : query,
    labels: options.map((option) => option.label),
    match,
  })

  // The Web half opens by typing or by an arrow key. A phone's keyboard has no
  // arrows, so there the options would stay out of sight until a guess at one
  // was typed.
  const openWhole = () => {
    if (open) return
    setWhole(true)
    setOpen(true)
  }

  const close = useCallback(() => {
    setOpen(false)
    setWhole(false)
    setActive(null)
  }, [])

  const toggle = (option: HozoComboboxOption<T>) => {
    if (!several || !chosen) return
    const next = toggleChosen(chosen, option.value)
    if (several.value === undefined) setOwn(next)
    several.onValueChange?.(next)
  }

  const remove = (option: HozoComboboxOption<T>) => {
    toggle(option)
    AccessibilityInfo.announceForAccessibility(
      message('hozo.combobox.removed', { label: option.label }),
    )
  }

  const commit = (index: number) => {
    const option = options[index]
    if (!option || option.disabled) return
    if (several) {
      toggle(option)
      // The whole list again, for the next one, with the highlight still here.
      setQuery('')
      setActive(index)
      return
    }
    setQuery(option.label)
    if (props.multiple !== true) props.onValueChange?.(option.value)
    close()
  }

  const [rootBox, rootText] = splitTextStyle([
    hozoClasses(className, nonControlSlotFacts),
    hozoAuthoredStyle(style),
  ])
  const [listBox, listText] = open
    ? splitTextStyle([
        hozoClasses(listClassName, nonControlSlotFacts),
        hozoAuthoredStyle(listStyle),
      ])
    : []
  const [emptyBox, emptyText] = open
    ? splitTextStyle(hozoClasses(emptyClassName, nonControlSlotFacts))
    : []
  const inputFacts = {
    ...comboboxInputSlotConstants,
    focused: inputInteraction.focused,
    focusVisible: inputInteraction.focusVisible,
    'aria-expanded': open,
    'aria-invalid': String(invalid) === 'true',
  } satisfies ComboboxInputSlotFacts

  const [chosenItemBox, chosenItemText] = several
    ? splitTextStyle(hozoClasses(several.chosenItemClassName, nonControlSlotFacts))
    : []

  const list = open ? (
    <PatternScrollContainer
      // Floating, it has the room beside the field and no more.
      enabled={floats || hozoListScrollY}
      accessibilityRole="list"
      accessibilityLabel={accessibilityLabel}
      style={listBox}
    >
      {visible.length === 0 ? (
        <View style={emptyBox}>{hozoTextChildren(empty, [rootText, listText, emptyText])}</View>
      ) : (
        visible.map((index, at) => {
          const option = options[index]
          if (!option) return null
          // A Native menuitem announces disabled, but its Web div does
          // not become :disabled/:enabled or own DOM focus as a result.
          // With one value `selected` is where the arrows are; with
          // several it is what is chosen.
          const selected = chosen ? chosen.includes(option.value) : at === active
          const look = (interaction: InteractionState) => {
            const facts = {
              hovered: interaction.hovered,
              pressed: interaction.pressed,
              ...listOptionSlotConstants,
              'aria-selected': selected,
              'aria-disabled': Boolean(option.disabled),
            } satisfies OptionState
            return splitTextStyle([
              rootText,
              listText,
              hozoClasses(optionClassName, facts),
              several && at === active
                ? hozoClasses(several.activeOptionClassName, facts)
                : undefined,
              hozoOptionStyle?.(facts),
              hozoAuthoredStyle(optionStyle),
            ])
          }
          const content = option.render ?? option.label
          return (
            <Pressable
              key={`option-${index}`}
              accessibilityRole="menuitem"
              accessibilityState={{
                selected,
                disabled: option.disabled,
              }}
              disabled={option.disabled}
              style={(interaction) => look(interaction)[0]}
              onPress={() => commit(index)}
            >
              {(interaction) => labelText(content, look(interaction)[1])}
            </Pressable>
          )
        })
      )}
    </PatternScrollContainer>
  ) : null

  return (
    <View style={rootBox}>
      {several && shown.length > 0 ? (
        <View
          accessibilityRole="list"
          accessibilityLabel={message('hozo.combobox.chosen')}
          style={splitTextStyle(hozoClasses(several.chosenClassName, nonControlSlotFacts))[0]}
        >
          {shown.map((option) => (
            <View key={`chosen-${options.indexOf(option)}`} style={chosenItemBox}>
              <Text style={[rootText, chosenItemText]}>{option.label}</Text>
              {option.disabled ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={message('hozo.chip.remove', { label: option.label })}
                  style={(interaction) => removeLook(several.removeClassName, interaction)[0]}
                  onPress={() => remove(option)}
                >
                  {(interaction) => (
                    <Text
                      style={[
                        rootText,
                        chosenItemText,
                        removeLook(several.removeClassName, interaction)[1],
                      ]}
                      importantForAccessibility="no"
                      accessibilityElementsHidden
                    >
                      ×
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          ))}
        </View>
      ) : null}
      <TextInput
        ref={field}
        style={[
          rootText,
          hozoClasses(inputClassName, inputFacts),
          hozoInputStyle?.(inputFacts),
          hozoAuthoredStyle(inputStyle) as StyleProp<TextStyle>,
        ]}
        accessibilityRole="combobox"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: open }}
        placeholder={placeholder}
        placeholderTextColor={hozoInputPlaceholderTextColor}
        value={query}
        onChangeText={(text: string) => {
          setQuery(text)
          setWhole(false)
          setOpen(true)
          setActive(null)
        }}
        onFocus={() => {
          inputHandlers.focus()
          openWhole()
        }}
        // Choosing closes the list and leaves the focus here, so the next
        // touch brings no focus event.
        onPress={openWhole}
        onBlur={() => {
          inputHandlers.blur()
          close()
        }}
        onPointerDown={inputHandlers.pointerDown}
        onPressIn={inputHandlers.pointerDown}
        onKeyDown={inputHandlers.keyDown}
        onKeyPress={({ nativeEvent: { key } }) => {
          inputHandlers.keyDown()
          // Reuse the Web active-index rule. Delivery of a hardware arrow key
          // is platform-owned; a committed value is not a highlighted option.
          if (key === 'ArrowDown' || key === 'ArrowUp') {
            setOpen(true)
            setActive(activeAfter(key, open ? active : null, visible.length))
          } else if (key === 'Backspace' && query === '') {
            const last = lastRemovable(shown)
            if (last) remove(last)
          } else if (key === 'Enter' && open && active !== null) {
            commit(visible[active] ?? -1)
          } else if (key === 'Escape') {
            if (open) close()
            else setQuery('')
          }
        }}
      />
      {list && floats ? (
        <FloatingList field={field} onClose={close}>
          {list}
        </FloatingList>
      ) : (
        list
      )}
    </View>
  )
}

const removeLook = (classes: string | undefined, interaction: InteractionState) =>
  splitTextStyle(
    hozoClasses(classes, {
      ...interaction,
      disabled: false,
      enabled: true,
      readOnly: true,
      'aria-disabled': false,
      'aria-selected': false,
      'aria-checked': false,
    }),
  )

export {
  HozoCombobox as Combobox,
  type HozoComboboxMultipleProps as ComboboxMultipleProps,
  type HozoComboboxOption as ComboboxOption,
  type HozoComboboxProps as ComboboxProps,
  type HozoComboboxSingleProps as ComboboxSingleProps,
}
