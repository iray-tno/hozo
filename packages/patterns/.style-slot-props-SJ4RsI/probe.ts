import type { JSXElementConstructor } from 'react'
import type * as W from '../src/index.ts'
import type * as N from '../src/index.native.ts'
import type * as Facts from '../src/slot-facts.native.ts'
type PropsOf<T> = T extends JSXElementConstructor<infer P> ? P : never
type ClassKeys<P> = P extends unknown ? Extract<keyof P, 'className' | `${string}ClassName`> : never
type Canonical<K> = K extends `Hozo${infer Name}` ? Name : K
type IsAny<T> = 0 extends (1 & T) ? true : false
type Unresolved<M> = {
  [K in keyof M & string]: K extends Capitalize<K>
    ? IsAny<M[K]> extends true ? `${K}: unresolved export`
      : [PropsOf<M[K]>] extends [never] ? never
      : unknown extends PropsOf<M[K]> ? `${K}: unresolved props` : never
    : never
}[keyof M & string]
type PublicSlots<M> = {
  [K in keyof M & string as [ClassKeys<PropsOf<M[K]>>] extends [never] ? never : Canonical<K>]: ClassKeys<PropsOf<M[K]>>
}
type Catalog = {
  CodeBlock: "className" | "lineClassName" | "gutterClassName" | "insClassName" | "delClassName" | "markClassName" | "copyClassName" | "captionClassName"
  SortableList: "className" | "itemClassName"
  SortableHandle: "className"
  SortableTarget: "className"
  Splitter: "className"
  ResizablePane: "className" | "paneClassName" | "handleClassName"
  Accordion: "className" | "sectionClassName" | "headingClassName" | "triggerClassName" | "panelClassName" | "panelContentClassName"
  Alert: "className"
  Avatar: "className" | "imageClassName" | "fallbackClassName" | "statusClassName"
  BottomSheet: "className" | "scrimClassName" | "sheetClassName" | "handleClassName" | "handleBarClassName"
  Checkbox: "className"
  Chip: "removeClassName"
  ColorPicker: "className" | "swatchClassName" | "selectedSwatchClassName" | "sliderClassName" | "thumbClassName" | "inputClassName" | "eyeDropperClassName"
  Carousel: "className" | "controlsClassName" | "controlClassName" | "positionClassName" | "slideClassName" | "pickerClassName" | "pickerItemClassName" | "currentPickerItemClassName"
  ContextMenu: "className" | "menuClassName" | "itemClassName"
  Combobox: "className" | "inputClassName" | "listClassName" | "optionClassName"
  CommandPalette: "className" | "scrimClassName" | "panelClassName" | "inputClassName" | "listClassName" | "groupHeadingClassName" | "itemClassName" | "activeItemClassName" | "detailClassName" | "shortcutClassName" | "emptyClassName"
  Dialog: "className"
  Drawer: "className" | "scrimClassName" | "panelClassName"
  Listbox: "className" | "optionClassName"
  Menu: "className" | "triggerClassName" | "menuClassName" | "itemClassName"
  Pagination: "className" | "itemClassName" | "currentItemClassName" | "disabledItemClassName" | "ellipsisClassName"
  Popover: "className" | "triggerClassName" | "panelClassName"
  RadioGroup: "className" | "optionClassName"
  Slider: "className" | "thumbClassName" | "fillClassName" | "railClassName"
  Stepper: "className" | "stepClassName" | "completedStepClassName" | "currentStepClassName" | "errorStepClassName" | "indicatorClassName" | "completedIndicatorClassName" | "currentIndicatorClassName" | "errorIndicatorClassName" | "descriptionClassName"
  Switch: "className"
  Tabs: "className" | "tabListClassName" | "tabClassName" | "panelClassName"
  ToastViewport: "className" | "toastClassName" | "dangerToastClassName" | "messageClassName" | "actionClassName" | "dismissClassName"
  Toolbar: "className"
  Tooltip: "className"
  Tree: "className" | "rowClassName"
}
type Delta<A,B> = {
  [K in keyof A & string]: K extends keyof B
    ? `${K}.${Exclude<A[K],B[K]> & string}`
    : `${K}.*`
}[keyof A & string]
type ActualWeb = PublicSlots<typeof W>
type ActualNative = PublicSlots<typeof N>
declare const web: [Delta<ActualWeb,Catalog> | Delta<Catalog,ActualWeb>] extends [never] ? true : (Delta<ActualWeb,Catalog> | Delta<Catalog,ActualWeb>) & string
declare const native: [Delta<ActualNative,Catalog> | Delta<Catalog,ActualNative>] extends [never] ? true : (Delta<ActualNative,Catalog> | Delta<Catalog,ActualNative>) & string
export const webHasEverySlot: true = web
export const nativeHasEverySlot: true = native
declare const resolved: [Unresolved<typeof W> | Unresolved<typeof N>] extends [never] ? true : (Unresolved<typeof W> | Unresolved<typeof N>) & string
export const exportsHaveReadableTypes: true = resolved
export const Chip_hozoRemoveStyle: true = null as unknown as ("hozoRemoveStyle" extends keyof PropsOf<typeof N.Chip> ? true : "Chip.hozoRemoveStyle missing declaration")
export const Chip_hozoRemoveStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Chip>["hozoRemoveStyle"]>>[0] extends Facts.ChipSlotFacts ? true : "Chip.hozoRemoveStyle wrong facts")
export const ColorPicker_hozoSwatchStyle: true = null as unknown as ("hozoSwatchStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.hozoSwatchStyle missing declaration")
export const ColorPicker_hozoSwatchStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.ColorPicker>["hozoSwatchStyle"]>>[0] extends Facts.ColorPickerSlotFacts ? true : "ColorPicker.hozoSwatchStyle wrong facts")
export const ColorPicker_hozoSelectedSwatchStyle: true = null as unknown as ("hozoSelectedSwatchStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.hozoSelectedSwatchStyle missing declaration")
export const ColorPicker_hozoSelectedSwatchStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.ColorPicker>["hozoSelectedSwatchStyle"]>>[0] extends Facts.ColorPickerSlotFacts ? true : "ColorPicker.hozoSelectedSwatchStyle wrong facts")
export const ColorPicker_hozoThumbStyle: true = null as unknown as ("hozoThumbStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.hozoThumbStyle missing declaration")
export const ColorPicker_hozoThumbStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.ColorPicker>["hozoThumbStyle"]>>[0] extends Facts.SliderThumbSlotFacts ? true : "ColorPicker.hozoThumbStyle wrong facts")
export const ColorPicker_hozoInputStyle: true = null as unknown as ("hozoInputStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.hozoInputStyle missing declaration")
export const ColorPicker_hozoInputStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.ColorPicker>["hozoInputStyle"]>>[0] extends Facts.TextInputSlotFacts ? true : "ColorPicker.hozoInputStyle wrong facts")
export const Combobox_hozoInputStyle: true = null as unknown as ("hozoInputStyle" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.hozoInputStyle missing declaration")
export const Combobox_hozoInputStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Combobox>["hozoInputStyle"]>>[0] extends Facts.ComboboxInputSlotFacts ? true : "Combobox.hozoInputStyle wrong facts")
export const Combobox_hozoOptionStyle: true = null as unknown as ("hozoOptionStyle" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.hozoOptionStyle missing declaration")
export const Combobox_hozoOptionStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Combobox>["hozoOptionStyle"]>>[0] extends Facts.ListOptionSlotFacts ? true : "Combobox.hozoOptionStyle wrong facts")
export const CommandPalette_hozoInputStyle: true = null as unknown as ("hozoInputStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.hozoInputStyle missing declaration")
export const CommandPalette_hozoInputStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.CommandPalette>["hozoInputStyle"]>>[0] extends Facts.CommandInputSlotFacts ? true : "CommandPalette.hozoInputStyle wrong facts")
export const CommandPalette_hozoItemStyle: true = null as unknown as ("hozoItemStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.hozoItemStyle missing declaration")
export const CommandPalette_hozoItemStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.CommandPalette>["hozoItemStyle"]>>[0] extends Facts.CommandPaletteSlotFacts ? true : "CommandPalette.hozoItemStyle wrong facts")
export const CommandPalette_hozoActiveItemStyle: true = null as unknown as ("hozoActiveItemStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.hozoActiveItemStyle missing declaration")
export const CommandPalette_hozoActiveItemStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.CommandPalette>["hozoActiveItemStyle"]>>[0] extends Facts.CommandPaletteSlotFacts ? true : "CommandPalette.hozoActiveItemStyle wrong facts")
export const Listbox_hozoOptionStyle: true = null as unknown as ("hozoOptionStyle" extends keyof PropsOf<typeof N.Listbox> ? true : "Listbox.hozoOptionStyle missing declaration")
export const Listbox_hozoOptionStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Listbox>["hozoOptionStyle"]>>[0] extends Facts.ListOptionSlotFacts ? true : "Listbox.hozoOptionStyle wrong facts")
export const Menu_hozoTriggerStyle: true = null as unknown as ("hozoTriggerStyle" extends keyof PropsOf<typeof N.Menu> ? true : "Menu.hozoTriggerStyle missing declaration")
export const Menu_hozoTriggerStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Menu>["hozoTriggerStyle"]>>[0] extends Facts.MenuTriggerSlotFacts ? true : "Menu.hozoTriggerStyle wrong facts")
export const Menu_hozoItemStyle: true = null as unknown as ("hozoItemStyle" extends keyof PropsOf<typeof N.Menu> ? true : "Menu.hozoItemStyle missing declaration")
export const Menu_hozoItemStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Menu>["hozoItemStyle"]>>[0] extends Facts.MenuItemSlotFacts ? true : "Menu.hozoItemStyle wrong facts")
export const Pagination_hozoItemStyle: true = null as unknown as ("hozoItemStyle" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.hozoItemStyle missing declaration")
export const Pagination_hozoItemStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Pagination>["hozoItemStyle"]>>[0] extends Facts.PaginationSlotFacts ? true : "Pagination.hozoItemStyle wrong facts")
export const Pagination_hozoCurrentItemStyle: true = null as unknown as ("hozoCurrentItemStyle" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.hozoCurrentItemStyle missing declaration")
export const Pagination_hozoCurrentItemStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Pagination>["hozoCurrentItemStyle"]>>[0] extends Facts.PaginationSlotFacts ? true : "Pagination.hozoCurrentItemStyle wrong facts")
export const Pagination_hozoDisabledItemStyle: true = null as unknown as ("hozoDisabledItemStyle" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.hozoDisabledItemStyle missing declaration")
export const Pagination_hozoDisabledItemStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Pagination>["hozoDisabledItemStyle"]>>[0] extends Facts.PaginationSlotFacts ? true : "Pagination.hozoDisabledItemStyle wrong facts")
export const Stepper_hozoStepStyle: true = null as unknown as ("hozoStepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.hozoStepStyle missing declaration")
export const Stepper_hozoStepStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Stepper>["hozoStepStyle"]>>[0] extends Facts.StepperSlotFacts ? true : "Stepper.hozoStepStyle wrong facts")
export const Stepper_hozoCompletedStepStyle: true = null as unknown as ("hozoCompletedStepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.hozoCompletedStepStyle missing declaration")
export const Stepper_hozoCompletedStepStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Stepper>["hozoCompletedStepStyle"]>>[0] extends Facts.StepperSlotFacts ? true : "Stepper.hozoCompletedStepStyle wrong facts")
export const Stepper_hozoCurrentStepStyle: true = null as unknown as ("hozoCurrentStepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.hozoCurrentStepStyle missing declaration")
export const Stepper_hozoCurrentStepStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Stepper>["hozoCurrentStepStyle"]>>[0] extends Facts.StepperSlotFacts ? true : "Stepper.hozoCurrentStepStyle wrong facts")
export const Stepper_hozoErrorStepStyle: true = null as unknown as ("hozoErrorStepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.hozoErrorStepStyle missing declaration")
export const Stepper_hozoErrorStepStyle_facts: true = null as unknown as (Parameters<NonNullable<PropsOf<typeof N.Stepper>["hozoErrorStepStyle"]>>[0] extends Facts.StepperSlotFacts ? true : "Stepper.hozoErrorStepStyle wrong facts")
export const CodeBlock_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.style missing style prop")
export const CodeBlock_lineClassName_style: true = null as unknown as ("lineStyle" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.lineStyle missing style prop")
export const CodeBlock_gutterClassName_style: true = null as unknown as ("gutterStyle" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.gutterStyle missing style prop")
export const CodeBlock_insClassName_style: true = null as unknown as ("insStyle" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.insStyle missing style prop")
export const CodeBlock_delClassName_style: true = null as unknown as ("delStyle" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.delStyle missing style prop")
export const CodeBlock_markClassName_style: true = null as unknown as ("markStyle" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.markStyle missing style prop")
export const CodeBlock_copyClassName_style: true = null as unknown as ("copyStyle" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.copyStyle missing style prop")
export const CodeBlock_captionClassName_style: true = null as unknown as ("captionStyle" extends keyof PropsOf<typeof N.CodeBlock> ? true : "CodeBlock.captionStyle missing style prop")
export const SortableList_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.SortableList> ? true : "SortableList.style missing style prop")
export const SortableList_itemClassName_style: true = null as unknown as ("itemStyle" extends keyof PropsOf<typeof N.SortableList> ? true : "SortableList.itemStyle missing style prop")
export const SortableHandle_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.SortableHandle> ? true : "SortableHandle.style missing style prop")
export const SortableTarget_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.SortableTarget> ? true : "SortableTarget.style missing style prop")
export const Splitter_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Splitter> ? true : "Splitter.style missing style prop")
export const ResizablePane_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.ResizablePane> ? true : "ResizablePane.style missing style prop")
export const ResizablePane_paneClassName_style: true = null as unknown as ("paneStyle" extends keyof PropsOf<typeof N.ResizablePane> ? true : "ResizablePane.paneStyle missing style prop")
export const ResizablePane_handleClassName_style: true = null as unknown as ("handleStyle" extends keyof PropsOf<typeof N.ResizablePane> ? true : "ResizablePane.handleStyle missing style prop")
export const Accordion_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Accordion> ? true : "Accordion.style missing style prop")
export const Accordion_sectionClassName_style: true = null as unknown as ("sectionStyle" extends keyof PropsOf<typeof N.Accordion> ? true : "Accordion.sectionStyle missing style prop")
export const Accordion_triggerClassName_style: true = null as unknown as ("triggerStyle" extends keyof PropsOf<typeof N.Accordion> ? true : "Accordion.triggerStyle missing style prop")
export const Accordion_panelClassName_style: true = null as unknown as ("panelStyle" extends keyof PropsOf<typeof N.Accordion> ? true : "Accordion.panelStyle missing style prop")
export const Accordion_panelContentClassName_style: true = null as unknown as ("panelContentStyle" extends keyof PropsOf<typeof N.Accordion> ? true : "Accordion.panelContentStyle missing style prop")
export const Alert_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Alert> ? true : "Alert.style missing style prop")
export const Avatar_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Avatar> ? true : "Avatar.style missing style prop")
export const Avatar_imageClassName_style: true = null as unknown as ("imageStyle" extends keyof PropsOf<typeof N.Avatar> ? true : "Avatar.imageStyle missing style prop")
export const Avatar_fallbackClassName_style: true = null as unknown as ("fallbackStyle" extends keyof PropsOf<typeof N.Avatar> ? true : "Avatar.fallbackStyle missing style prop")
export const Avatar_statusClassName_style: true = null as unknown as ("statusStyle" extends keyof PropsOf<typeof N.Avatar> ? true : "Avatar.statusStyle missing style prop")
export const BottomSheet_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.BottomSheet> ? true : "BottomSheet.style missing style prop")
export const BottomSheet_scrimClassName_style: true = null as unknown as ("scrimStyle" extends keyof PropsOf<typeof N.BottomSheet> ? true : "BottomSheet.scrimStyle missing style prop")
export const BottomSheet_sheetClassName_style: true = null as unknown as ("sheetStyle" extends keyof PropsOf<typeof N.BottomSheet> ? true : "BottomSheet.sheetStyle missing style prop")
export const BottomSheet_handleClassName_style: true = null as unknown as ("handleStyle" extends keyof PropsOf<typeof N.BottomSheet> ? true : "BottomSheet.handleStyle missing style prop")
export const BottomSheet_handleBarClassName_style: true = null as unknown as ("handleBarStyle" extends keyof PropsOf<typeof N.BottomSheet> ? true : "BottomSheet.handleBarStyle missing style prop")
export const Checkbox_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Checkbox> ? true : "Checkbox.style missing style prop")
export const Chip_removeClassName_style: true = null as unknown as ("removeStyle" extends keyof PropsOf<typeof N.Chip> ? true : "Chip.removeStyle missing style prop")
export const ColorPicker_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.style missing style prop")
export const ColorPicker_swatchClassName_style: true = null as unknown as ("swatchStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.swatchStyle missing style prop")
export const ColorPicker_selectedSwatchClassName_style: true = null as unknown as ("selectedSwatchStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.selectedSwatchStyle missing style prop")
export const ColorPicker_sliderClassName_style: true = null as unknown as ("sliderStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.sliderStyle missing style prop")
export const ColorPicker_thumbClassName_style: true = null as unknown as ("thumbStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.thumbStyle missing style prop")
export const ColorPicker_inputClassName_style: true = null as unknown as ("inputStyle" extends keyof PropsOf<typeof N.ColorPicker> ? true : "ColorPicker.inputStyle missing style prop")
export const Carousel_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Carousel> ? true : "Carousel.style missing style prop")
export const ContextMenu_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.ContextMenu> ? true : "ContextMenu.style missing style prop")
export const Combobox_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.style missing style prop")
export const Combobox_inputClassName_style: true = null as unknown as ("inputStyle" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.inputStyle missing style prop")
export const Combobox_listClassName_style: true = null as unknown as ("listStyle" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.listStyle missing style prop")
export const Combobox_optionClassName_style: true = null as unknown as ("optionStyle" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.optionStyle missing style prop")
export const CommandPalette_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.style missing style prop")
export const CommandPalette_scrimClassName_style: true = null as unknown as ("scrimStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.scrimStyle missing style prop")
export const CommandPalette_panelClassName_style: true = null as unknown as ("panelStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.panelStyle missing style prop")
export const CommandPalette_inputClassName_style: true = null as unknown as ("inputStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.inputStyle missing style prop")
export const CommandPalette_listClassName_style: true = null as unknown as ("listStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.listStyle missing style prop")
export const CommandPalette_groupHeadingClassName_style: true = null as unknown as ("groupHeadingStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.groupHeadingStyle missing style prop")
export const CommandPalette_itemClassName_style: true = null as unknown as ("itemStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.itemStyle missing style prop")
export const CommandPalette_activeItemClassName_style: true = null as unknown as ("activeItemStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.activeItemStyle missing style prop")
export const CommandPalette_detailClassName_style: true = null as unknown as ("detailStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.detailStyle missing style prop")
export const CommandPalette_shortcutClassName_style: true = null as unknown as ("shortcutStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.shortcutStyle missing style prop")
export const CommandPalette_emptyClassName_style: true = null as unknown as ("emptyStyle" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.emptyStyle missing style prop")
export const Dialog_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Dialog> ? true : "Dialog.style missing style prop")
export const Drawer_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Drawer> ? true : "Drawer.style missing style prop")
export const Drawer_scrimClassName_style: true = null as unknown as ("scrimStyle" extends keyof PropsOf<typeof N.Drawer> ? true : "Drawer.scrimStyle missing style prop")
export const Drawer_panelClassName_style: true = null as unknown as ("panelStyle" extends keyof PropsOf<typeof N.Drawer> ? true : "Drawer.panelStyle missing style prop")
export const Listbox_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Listbox> ? true : "Listbox.style missing style prop")
export const Listbox_optionClassName_style: true = null as unknown as ("optionStyle" extends keyof PropsOf<typeof N.Listbox> ? true : "Listbox.optionStyle missing style prop")
export const Menu_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Menu> ? true : "Menu.style missing style prop")
export const Menu_triggerClassName_style: true = null as unknown as ("triggerStyle" extends keyof PropsOf<typeof N.Menu> ? true : "Menu.triggerStyle missing style prop")
export const Menu_menuClassName_style: true = null as unknown as ("menuStyle" extends keyof PropsOf<typeof N.Menu> ? true : "Menu.menuStyle missing style prop")
export const Menu_itemClassName_style: true = null as unknown as ("itemStyle" extends keyof PropsOf<typeof N.Menu> ? true : "Menu.itemStyle missing style prop")
export const Pagination_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.style missing style prop")
export const Pagination_itemClassName_style: true = null as unknown as ("itemStyle" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.itemStyle missing style prop")
export const Pagination_currentItemClassName_style: true = null as unknown as ("currentItemStyle" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.currentItemStyle missing style prop")
export const Pagination_disabledItemClassName_style: true = null as unknown as ("disabledItemStyle" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.disabledItemStyle missing style prop")
export const Pagination_ellipsisClassName_style: true = null as unknown as ("ellipsisStyle" extends keyof PropsOf<typeof N.Pagination> ? true : "Pagination.ellipsisStyle missing style prop")
export const Popover_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Popover> ? true : "Popover.style missing style prop")
export const Popover_triggerClassName_style: true = null as unknown as ("triggerStyle" extends keyof PropsOf<typeof N.Popover> ? true : "Popover.triggerStyle missing style prop")
export const Popover_panelClassName_style: true = null as unknown as ("panelStyle" extends keyof PropsOf<typeof N.Popover> ? true : "Popover.panelStyle missing style prop")
export const RadioGroup_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.RadioGroup> ? true : "RadioGroup.style missing style prop")
export const RadioGroup_optionClassName_style: true = null as unknown as ("optionStyle" extends keyof PropsOf<typeof N.RadioGroup> ? true : "RadioGroup.optionStyle missing style prop")
export const Slider_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Slider> ? true : "Slider.style missing style prop")
export const Slider_thumbClassName_style: true = null as unknown as ("thumbStyle" extends keyof PropsOf<typeof N.Slider> ? true : "Slider.thumbStyle missing style prop")
export const Slider_fillClassName_style: true = null as unknown as ("fillStyle" extends keyof PropsOf<typeof N.Slider> ? true : "Slider.fillStyle missing style prop")
export const Slider_railClassName_style: true = null as unknown as ("railStyle" extends keyof PropsOf<typeof N.Slider> ? true : "Slider.railStyle missing style prop")
export const Stepper_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.style missing style prop")
export const Stepper_stepClassName_style: true = null as unknown as ("stepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.stepStyle missing style prop")
export const Stepper_completedStepClassName_style: true = null as unknown as ("completedStepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.completedStepStyle missing style prop")
export const Stepper_currentStepClassName_style: true = null as unknown as ("currentStepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.currentStepStyle missing style prop")
export const Stepper_errorStepClassName_style: true = null as unknown as ("errorStepStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.errorStepStyle missing style prop")
export const Stepper_indicatorClassName_style: true = null as unknown as ("indicatorStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.indicatorStyle missing style prop")
export const Stepper_completedIndicatorClassName_style: true = null as unknown as ("completedIndicatorStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.completedIndicatorStyle missing style prop")
export const Stepper_currentIndicatorClassName_style: true = null as unknown as ("currentIndicatorStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.currentIndicatorStyle missing style prop")
export const Stepper_errorIndicatorClassName_style: true = null as unknown as ("errorIndicatorStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.errorIndicatorStyle missing style prop")
export const Stepper_descriptionClassName_style: true = null as unknown as ("descriptionStyle" extends keyof PropsOf<typeof N.Stepper> ? true : "Stepper.descriptionStyle missing style prop")
export const Switch_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Switch> ? true : "Switch.style missing style prop")
export const Tabs_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Tabs> ? true : "Tabs.style missing style prop")
export const Tabs_tabListClassName_style: true = null as unknown as ("tabListStyle" extends keyof PropsOf<typeof N.Tabs> ? true : "Tabs.tabListStyle missing style prop")
export const Tabs_tabClassName_style: true = null as unknown as ("tabStyle" extends keyof PropsOf<typeof N.Tabs> ? true : "Tabs.tabStyle missing style prop")
export const Tabs_panelClassName_style: true = null as unknown as ("panelStyle" extends keyof PropsOf<typeof N.Tabs> ? true : "Tabs.panelStyle missing style prop")
export const ToastViewport_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.ToastViewport> ? true : "ToastViewport.style missing style prop")
export const Toolbar_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Toolbar> ? true : "Toolbar.style missing style prop")
export const Tooltip_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Tooltip> ? true : "Tooltip.style missing style prop")
export const Tree_className_style: true = null as unknown as ("style" extends keyof PropsOf<typeof N.Tree> ? true : "Tree.style missing style prop")
export const Tree_rowClassName_style: true = null as unknown as ("rowStyle" extends keyof PropsOf<typeof N.Tree> ? true : "Tree.rowStyle missing style prop")
export const Combobox_hozoInputPlaceholderTextColor: true = null as unknown as ("hozoInputPlaceholderTextColor" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.hozoInputPlaceholderTextColor missing layout/property declaration")
export const Combobox_hozoListScrollY: true = null as unknown as ("hozoListScrollY" extends keyof PropsOf<typeof N.Combobox> ? true : "Combobox.hozoListScrollY missing layout/property declaration")
export const CommandPalette_hozoInputPlaceholderTextColor: true = null as unknown as ("hozoInputPlaceholderTextColor" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.hozoInputPlaceholderTextColor missing layout/property declaration")
export const CommandPalette_hozoListScrollY: true = null as unknown as ("hozoListScrollY" extends keyof PropsOf<typeof N.CommandPalette> ? true : "CommandPalette.hozoListScrollY missing layout/property declaration")
export const Dialog_hozoScrollY: true = null as unknown as ("hozoScrollY" extends keyof PropsOf<typeof N.Dialog> ? true : "Dialog.hozoScrollY missing layout/property declaration")
export const Dialog_hozoBackdropStyle: true = null as unknown as ("hozoBackdropStyle" extends keyof PropsOf<typeof N.Dialog> ? true : "Dialog.hozoBackdropStyle missing layout/property declaration")
export const Listbox_hozoScrollY: true = null as unknown as ("hozoScrollY" extends keyof PropsOf<typeof N.Listbox> ? true : "Listbox.hozoScrollY missing layout/property declaration")
// Negative controls: the type comparison must detect both directions,
// including a new component absent from the catalog entirely.
export const controlMissing: 'Extra.newClassName' = null as unknown as Delta<{Extra:'newClassName'}, {Extra:'className'}>
export const controlNewComponent: 'Extra.*' = null as unknown as Delta<{Extra:'className'}, {}>
export const controlSpurious: 'Extra.fakeClassName' = null as unknown as Delta<{Extra:'fakeClassName'}, {Extra:'className'}>
export const controlUnresolved: 'Extra: unresolved export' = null as unknown as Unresolved<{Extra:any}>
