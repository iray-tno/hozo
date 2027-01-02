// Build-time source of truth, never imported by an application. A slot's
// presence is an inventory entry, not a claim that its owner has been audited.
const supplied = (alias) => ({ alias })
const absentAriaFacts = {
  'aria-disabled': false,
  'aria-selected': false,
  'aria-checked': false,
}
const textInputFacts = {
  disabled: supplied('__hozoSlotDisabled'),
  enabled: supplied('__hozoSlotEnabled'),
  readOnly: supplied('__hozoSlotReadOnly'),
  ...absentAriaFacts,
}
const editableInputFacts = {
  ...textInputFacts,
  disabled: false,
  enabled: true,
  readOnly: false,
}
const nonControlFacts = {
  disabled: false,
  enabled: false,
  readOnly: true,
  ...absentAriaFacts,
}

// Actual Native consumers supply live values; these definitions do not
// observe events, infer state, or declare an owner audited.
const buttonConstantFacts = { readOnly: true, ...absentAriaFacts }
const buttonLiveFacts = ['hovered', 'pressed', 'focused', 'focusVisible', 'disabled', 'enabled']
export const formFactProfiles = {
  FormButton: {
    constants: buttonConstantFacts,
    live: buttonLiveFacts,
  },
  PickerButton: {
    constants: buttonConstantFacts,
    live: [...buttonLiveFacts, 'aria-expanded'],
  },
  FilePicker: {
    constants: { ...buttonConstantFacts, 'aria-busy': false },
    live: buttonLiveFacts,
  },
  CalendarDay: {
    constants: { disabled: false, enabled: false, readOnly: true, 'aria-checked': false },
    live: [
      'hovered',
      'pressed',
      'focused',
      'focusVisible',
      'aria-selected',
      'aria-disabled',
      'data-hozo-outside',
      'data-hozo-disabled',
      'data-hozo-range-start',
      'data-hozo-range-end',
      'data-hozo-in-range',
    ],
  },
  TimeValue: {
    constants: {
      disabled: false,
      enabled: false,
      readOnly: true,
      'aria-selected': false,
      'aria-checked': false,
    },
    live: ['hovered', 'focused', 'focusVisible', 'aria-disabled', 'data-hozo-disabled'],
  },
  TextAreaField: {
    constants: absentAriaFacts,
    live: [
      'focused',
      'focusVisible',
      'disabled',
      'enabled',
      'readOnly',
      'aria-invalid',
      'aria-required',
    ],
  },
  SelectControl: {
    constants: { readOnly: true, ...absentAriaFacts, 'aria-expanded': false },
    live: [
      'hovered',
      'pressed',
      'focused',
      'focusVisible',
      'disabled',
      'enabled',
      'aria-invalid',
      'aria-required',
    ],
  },
  SelectOption: {
    constants: { readOnly: true, 'aria-checked': false },
    live: ['pressed', 'disabled', 'enabled', 'aria-selected', 'aria-disabled'],
  },
}
export const profiles = {
  NonControl: {
    facts: nonControlFacts,
    note: 'A non-editable, non-form decorative element is neither disabled nor enabled and carries none of these ARIA attributes. Parent events are unavailable, not false.',
  },
  Chip: {
    facts: {
      disabled: supplied('__hozoSlotDisabled'),
      enabled: supplied('__hozoSlotEnabled'),
      'aria-pressed': supplied('__hozoSlotAriaPressed'),
      'has-disabled': supplied('__hozoSlotHasDisabled'),
      'has-aria-pressed': supplied('__hozoSlotHasAriaPressed'),
      'aria-checked': false,
      'aria-disabled': false,
    },
    note: 'A standalone toggle or composite span and its remove button have different facts; the actual Chip supplies them. Neither invents aria-checked/disabled. The span is told about the buttons inside it, as `:has()` finds them on the Web.',
  },
  Pagination: {
    facts: {
      disabled: supplied('__hozoSlotDisabled'),
      enabled: supplied('__hozoSlotEnabled'),
      'aria-disabled': supplied('__hozoSlotAriaDisabled'),
      'aria-selected': false,
    },
    note: 'Disabled Web buttons use :disabled, links use aria-disabled; aria-current is not aria-selected.',
  },
  BreadcrumbLink: {
    facts: nonControlFacts,
    note: 'An ancestor is always a link: never disabled, never a form control, no selection or checked state. Its own hover, press and focus are live; the current page is a label, not one of these.',
  },
  Stepper: {
    facts: {
      disabled: supplied('__hozoSlotDisabled'),
      enabled: supplied('__hozoSlotEnabled'),
      'aria-selected': false,
      'aria-disabled': false,
    },
    note: 'The owner can be a button or a descriptive row. Event availability stays outside negation; semantic predicates still describe the row.',
  },
  ColorPicker: {
    facts: {
      disabled: supplied('__hozoSlotDisabled'),
      enabled: supplied('__hozoSlotEnabled'),
      'aria-checked': supplied('__hozoSlotAriaChecked'),
      'aria-disabled': false,
      'aria-selected': false,
    },
    note: 'Each radio owns checked/disabled; Native announcements do not create absent Web attributes.',
  },
  SliderThumb: {
    facts: {
      ...nonControlFacts,
      'aria-disabled': supplied('__hozoSlotAriaDisabled'),
    },
    note: 'The adjustable div owns non-touch focus and aria-disabled, not form disabled/enabled. Its Native track consumes pointers; the thumb cannot borrow pointer state.',
  },
  CommandPalette: {
    facts: {
      disabled: false,
      enabled: false,
      'aria-disabled': supplied('__hozoSlotAriaDisabled'),
      'aria-selected': supplied('__hozoSlotAriaSelected'),
      'aria-checked': false,
    },
    note: 'Option divs are neither disabled nor enabled controls. The Web input keeps focus, not its active option.',
  },
  TextInput: {
    facts: textInputFacts,
    note: 'Only the real input supplies focus and mutability; disabled fields are read-only too.',
  },
  CommandInput: {
    facts: {
      ...editableInputFacts,
      'aria-expanded': true,
    },
    note: 'The real command search input is always editable and expanded while mounted on Web; options do not own its focus.',
  },
  ComboboxInput: {
    facts: {
      ...editableInputFacts,
      'aria-expanded': supplied('__hozoSlotAriaExpanded'),
      'aria-invalid': supplied('__hozoSlotAriaInvalid'),
    },
    note: 'The editable input owns focus and the popup expanded state; neither list nor option lends it events.',
  },
  ListOption: {
    facts: {
      ...nonControlFacts,
      'aria-disabled': supplied('__hozoSlotAriaDisabled'),
      'aria-selected': supplied('__hozoSlotAriaSelected'),
    },
    note: 'Option divs are non-form owners. Each widget supplies its own selection meaning; focus ownership is declared per slot.',
  },
  MenuTrigger: {
    facts: {
      ...nonControlFacts,
      enabled: true,
      'aria-expanded': supplied('__hozoSlotAriaExpanded'),
    },
    note: 'The real button is enabled and non-editable. It owns expanded state, not item disabled announcements or selection.',
  },
  MenuItem: {
    facts: {
      ...nonControlFacts,
      'aria-disabled': supplied('__hozoSlotAriaDisabled'),
    },
    note: 'An action div owns focus and aria-disabled, not form disabled/enabled or selected/checked state.',
  },
  OtpDecoration: {
    facts: {
      disabled: false,
      enabled: false,
      readOnly: true,
      'aria-disabled': false,
      'aria-selected': false,
      'aria-checked': false,
    },
    note: 'Non-editable divs/spans match read-only, neither disabled nor enabled. They never borrow input focus.',
  },
}

function slots(names, { secondary = false, overrides = {} } = {}) {
  return names.split(' ').map((classProp) => ({
    classProp,
    styleProp: classProp === 'className' ? 'style' : classProp.replace(/ClassName$/, 'Style'),
    lowering: classProp === 'className' ? 'root' : secondary ? 'secondary' : 'component-managed',
    owner: 'pending-audit',
    gate: 'pending-audit',
    composition: 'pending-audit',
    ...overrides[classProp],
  }))
}
const owned = (
  owner,
  profile,
  callback,
  {
    focus = true,
    pointer = true,
    optionalOwner = null,
    gate = 'always',
    composition = 'split-box-text',
    state = false,
  } = {},
) => ({
  owner,
  profile,
  callback,
  focus,
  pointer,
  optionalOwner,
  gate,
  composition,
  ...(state && { state }),
})

// Form inventory is deliberately separate from the closed Primitive mappings.
// A named slot here is not an assessed owner or a new compiler callback ABI.
function formSlots(names, paired = 'className', overrides = {}) {
  const styles = new Set(paired.split(' '))
  return slots(names, { overrides }).map((slot) => ({
    ...slot,
    lowering: 'component-managed',
    ...(styles.has(slot.classProp)
      ? {}
      : {
          styleProp: null,
          reason: 'No paired public Native style prop; inventory does not invent a carrier ABI.',
        }),
  }))
}
const pickerClasses =
  'className triggerClassName dialogClassName calendarClassName dayClassName headerClassName gridClassName monthButtonClassName'

function pickerOverrides(prefix, extra = {}) {
  return {
    className: {
      owner: `${prefix}-wrapper`,
      gate: 'always',
      composition: 'prepared-owner-contract; split-box-text',
    },
    triggerClassName: {
      owner: `${prefix}-trigger`,
      gate: 'always',
      composition: 'prepared-owner-contract; split-box-text',
    },
    dialogClassName: {
      owner: `${prefix}-dialog`,
      gate: 'open',
      composition: 'prepared-owner-contract; split-box-text',
    },
    calendarClassName: {
      owner: `${prefix}-calendar-wrapper`,
      gate: 'open',
      composition: 'prepared-owner-contract; split-box-text',
    },
    dayClassName: {
      owner: `${prefix}-calendar-day-cell`,
      gate: 'open; each-day',
      composition: 'prepared-owner-contract; split-box-text',
    },
    headerClassName: {
      owner: `${prefix}-calendar-header`,
      gate: 'open',
      composition: 'prepared-owner-contract; split-box-text',
    },
    gridClassName: {
      owner: `${prefix}-calendar-grid`,
      gate: 'open',
      composition: 'prepared-owner-contract; split-box-text',
    },
    monthButtonClassName: {
      owner: `${prefix}-calendar-month-button`,
      gate: 'open',
      composition: 'prepared-owner-contract; split-box-text',
    },
    ...extra,
  }
}

export const formComponents = {
  Calendar: formSlots(
    'className dayClassName headerClassName gridClassName monthButtonClassName',
    'className dayClassName headerClassName monthButtonClassName',
    {
      className: {
        owner: 'calendar-wrapper',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      dayClassName: {
        owner: 'calendar-day-cell',
        gate: 'each-day',
        composition: 'prepared-owner-contract; split-box-text',
      },
      headerClassName: {
        owner: 'calendar-header',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      gridClassName: {
        owner: 'calendar-grid',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      monthButtonClassName: {
        owner: 'calendar-month-button',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  ),
  DatePicker: formSlots(
    pickerClasses,
    'className triggerClassName dialogClassName',
    pickerOverrides('date-picker'),
  ),
  DateRangePicker: formSlots(
    pickerClasses,
    'className triggerClassName dialogClassName',
    pickerOverrides('date-range-picker'),
  ),
  DateTimePicker: formSlots(
    `${pickerClasses} doneClassName`,
    'className triggerClassName dialogClassName doneClassName',
    pickerOverrides('date-time-picker', {
      doneClassName: {
        owner: 'date-time-picker-done-button',
        gate: 'open',
        composition: 'prepared-owner-contract; split-box-text',
      },
    }),
  ),
  Field: formSlots(
    'className labelClassName requiredClassName descriptionClassName errorClassName',
    '',
    {
      className: {
        owner: 'field-wrapper',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      labelClassName: {
        owner: 'field-label',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      requiredClassName: {
        owner: 'field-required-mark',
        gate: 'required',
        composition: 'prepared-owner-contract',
      },
      descriptionClassName: {
        owner: 'field-description',
        gate: 'description-present',
        composition: 'prepared-owner-contract',
      },
      errorClassName: {
        owner: 'field-error',
        gate: 'error-present',
        composition: 'prepared-owner-contract',
      },
    },
  ),
  FileDropzone: formSlots('className activeClassName', 'className', {
    className: {
      owner: 'file-picker-button',
      gate: 'always',
      composition: 'prepared-owner-contract; split-box-text',
    },
    activeClassName: {
      owner: 'file-dropzone-drag-active',
      gate: 'web-drag-active',
      composition: 'prepared-owner-contract; web-only',
    },
  }),
  // #2930: a string, or a function of the field's state.
  InputGroup: formSlots('className', '', {
    className: { owner: 'input-group-box', gate: 'always', composition: 'classes' },
  }),
  Form: formSlots('className', 'className', {
    className: {
      owner: 'form-wrapper',
      gate: 'always',
      composition: 'prepared-owner-contract',
    },
  }),
  SubmitButton: formSlots('className', 'className', {
    className: {
      owner: 'submit-button',
      gate: 'always',
      composition: 'prepared-owner-contract; split-box-text',
    },
  }),
  NativeSelect: formSlots(
    'className indicatorClassName sheetClassName scrimClassName optionClassName',
    'className sheetClassName scrimClassName optionClassName',
    {
      className: {
        owner: 'native-select-control',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      indicatorClassName: {
        owner: 'native-select-indicator',
        gate: 'native-indicator-present',
        composition: 'prepared-owner-contract; native-only',
      },
      sheetClassName: {
        owner: 'native-select-sheet',
        gate: 'native-fallback-open',
        composition: 'prepared-owner-contract; native-only; split-box-text',
      },
      scrimClassName: {
        owner: 'native-select-scrim',
        gate: 'native-fallback-open',
        composition: 'prepared-owner-contract; native-only',
      },
      optionClassName: {
        owner: 'native-select-option',
        gate: 'native-fallback-open',
        composition: 'prepared-owner-contract; native-only; split-box-text',
      },
    },
  ),
  TextArea: formSlots(
    'className fieldClassName countClassName',
    'className fieldClassName countClassName',
    {
      className: {
        owner: 'textarea-wrapper',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      fieldClassName: {
        owner: 'textarea-field',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      countClassName: {
        owner: 'textarea-count',
        gate: 'maxLength-present',
        composition: 'prepared-owner-contract',
      },
    },
  ),
  TimePicker: formSlots(
    'className fieldClassName valueClassName periodClassName stepClassName',
    'className fieldClassName stepClassName',
    {
      className: {
        owner: 'time-picker-wrapper',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      fieldClassName: {
        owner: 'time-picker-field-group',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      valueClassName: {
        owner: 'time-picker-value-spinbutton',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      periodClassName: {
        owner: 'time-picker-period-button',
        gate: 'hour12',
        composition: 'prepared-owner-contract; split-box-text',
      },
      stepClassName: {
        owner: 'time-picker-step-button',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  ),
}

// Root and secondary props share the catalog even though this first slice
// deliberately preserves their existing, separate code-generation routes.
export const components = {
  CodeBlock: slots(
    'className lineClassName gutterClassName insClassName delClassName markClassName copyClassName captionClassName',
    {
      overrides: {
        className: {
          lowering: 'component-managed',
          owner: 'code-block-root',
          gate: 'always',
          composition: 'prepared-owner-contract; split-box-text',
        },
        lineClassName: {
          owner: 'code-block-line',
          gate: 'each-line',
          composition: 'prepared-owner-contract; split-box-text',
        },
        gutterClassName: {
          owner: 'code-block-gutter',
          gate: 'when-gutter',
          composition: 'prepared-owner-contract; split-box-text',
        },
        insClassName: {
          owner: 'code-block-ins',
          gate: 'when-ins-line',
          composition: 'prepared-owner-contract; split-box-text',
        },
        delClassName: {
          owner: 'code-block-del',
          gate: 'when-del-line',
          composition: 'prepared-owner-contract; split-box-text',
        },
        markClassName: {
          owner: 'code-block-mark',
          gate: 'when-mark-line',
          composition: 'prepared-owner-contract; split-box-text',
        },
        copyClassName: {
          owner: 'code-block-copy',
          gate: 'when-copy',
          composition: 'prepared-owner-contract; split-box-text',
        },
        captionClassName: {
          owner: 'code-block-caption',
          gate: 'always',
          composition: 'prepared-owner-contract',
        },
      },
    },
  ),
  // RFC 023: no prepared carrier yet. On Native each slot is resolved at
  // runtime from its classes, as Carousel's are; a row's transform is the
  // list's own and comes after the item style.
  SortableList: formSlots('className itemClassName', 'className itemClassName', {
    className: {
      owner: 'sortable-list-root',
      gate: 'always',
      composition: 'classes/explicit-style; split-box',
    },
    itemClassName: {
      owner: 'sortable-list-row',
      gate: 'each-item',
      composition: 'classes/explicit-style; split-box',
    },
  }),
  SortableHandle: formSlots('className', 'className', {
    className: {
      owner: 'sortable-handle',
      gate: 'always',
      composition: 'classes/explicit-style; split-box',
    },
  }),
  SortableTarget: formSlots('className', 'className', {
    className: {
      owner: 'sortable-target',
      gate: 'always',
      composition: 'classes/explicit-style; split-box',
    },
  }),
  Splitter: slots('className', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'splitter-handle',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
    },
  }),
  ResizablePane: slots('className paneClassName handleClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'resizable-pane-root',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      paneClassName: {
        owner: 'resizable-pane-pane',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      handleClassName: {
        owner: 'resizable-pane-handle',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
    },
  }),
  Accordion: slots(
    'className sectionClassName headingClassName triggerClassName panelClassName panelContentClassName',
    {
      overrides: {
        className: {
          lowering: 'component-managed',
          owner: 'accordion-root',
          gate: 'always',
          composition: 'prepared-owner-contract',
        },
        sectionClassName: {
          owner: 'accordion-section',
          gate: 'each-section',
          composition: 'prepared-owner-contract',
        },
        headingClassName: {
          owner: 'accordion-heading',
          gate: 'each-section',
          composition: 'prepared-owner-contract; split-box-text',
          styleProp: null,
          reason:
            'Native has no heading host or headingStyle: heading classes precede trigger classes on the trigger.',
        },
        triggerClassName: {
          owner: 'accordion-trigger',
          gate: 'each-section',
          composition: 'prepared-owner-contract; split-box-text',
        },
        panelClassName: {
          owner: 'accordion-panel',
          gate: 'each-panel',
          composition: 'prepared-owner-contract; split-box-text',
        },
        panelContentClassName: {
          owner: 'accordion-panel-content',
          gate: 'each-panel',
          composition: 'prepared-owner-contract; split-box-text',
        },
      },
    },
  ),
  Alert: [
    ...slots('className', {
      overrides: {
        className: {
          lowering: 'component-managed',
          owner: 'alert-root',
          gate: 'always',
          composition: 'prepared-owner-contract; split-box-text',
        },
      },
    }),
    // #3002: no prepared carrier yet, as AlertDialog.
    ...formSlots(
      'rowClassName contentClassName titleClassName actionClassName dismissClassName',
      '',
      {
        rowClassName: {
          owner: 'alert-row',
          gate: 'title-action-or-dismiss-present',
          composition: 'classes; split-box',
        },
        contentClassName: {
          owner: 'alert-content',
          gate: 'title-action-or-dismiss-present',
          composition: 'classes; split-box',
        },
        titleClassName: {
          owner: 'alert-title',
          gate: 'title-present',
          composition: 'root-text inheritance; classes',
        },
        actionClassName: {
          owner: 'alert-action-button',
          gate: 'action-present',
          composition: 'root-text inheritance; classes; split-box-text',
        },
        dismissClassName: {
          owner: 'alert-dismiss-button',
          gate: 'dismiss-present',
          composition: 'root-text inheritance; classes; split-box-text',
        },
      },
    ),
  ],
  Avatar: slots('className imageClassName fallbackClassName statusClassName', {
    secondary: true,
    overrides: {
      className: {
        owner: 'non-control-avatar-span',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'always',
        composition:
          'classes/explicit-style; split-box-text inheritance; radius forwarded to image',
      },
      imageClassName: {
        owner: 'non-control-image-img',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'src-defined-and-not-failed',
        composition: 'fill-geometry; classes/explicit-style',
      },
      fallbackClassName: {
        owner: 'non-control-fallback-span',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'src-absent-or-failed',
        composition: 'root-text inheritance; classes/explicit-style; split-box-text',
      },
      statusClassName: {
        owner: 'non-control-status-span',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'nonempty-status',
        composition: 'classes/explicit-style',
      },
    },
  }),
  BottomSheet: slots('className scrimClassName sheetClassName handleClassName handleBarClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'bottom-sheet-root',
        gate: 'when-mounted',
        composition: 'prepared-owner-contract',
      },
      scrimClassName: {
        owner: 'bottom-sheet-scrim',
        gate: 'when-mounted',
        composition: 'prepared-owner-contract',
      },
      sheetClassName: {
        owner: 'bottom-sheet-sheet',
        gate: 'when-mounted',
        composition: 'prepared-owner-contract; split-box-text',
      },
      handleClassName: {
        owner: 'bottom-sheet-handle',
        gate: 'when-mounted',
        composition: 'prepared-owner-contract',
      },
      handleBarClassName: {
        owner: 'bottom-sheet-handle-bar',
        gate: 'when-handle-bar',
        composition: 'prepared-owner-contract',
      },
    },
  }),
  Checkbox: slots('className', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'checkbox-root',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
  Chip: slots('className removeClassName', {
    secondary: true,
    overrides: {
      className: owned('toggle-or-composite-row', 'Chip', 'hozoStyle'),
      removeClassName: owned('remove-button', 'Chip', 'hozoRemoveStyle'),
    },
  }),
  ColorPicker: slots(
    'className swatchClassName selectedSwatchClassName sliderClassName thumbClassName inputClassName eyeDropperClassName',
    {
      secondary: true,
      overrides: {
        className: {
          owner: 'non-control-group-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'always',
          composition: 'classes/explicit-style',
        },
        sliderClassName: {
          owner: 'non-control-slider-track-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'each-channel-slider',
          composition: 'track gradient; classes/explicit-style',
        },
        thumbClassName: owned('adjustable-slider-thumb', 'SliderThumb', 'hozoThumbStyle', {
          pointer: false,
          composition:
            'thumb classes/callback/explicit-style; geometry-last; independent per slider',
        }),
        inputClassName: owned('real-hex-input', 'TextInput', 'hozoInputStyle', {
          pointer: false,
          composition: 'classes/callback/explicit-style; disabled-is-read-only',
        }),
        swatchClassName: owned('preset-radio', 'ColorPicker', 'hozoSwatchStyle', {
          composition: 'classes/callback/style; selected-slot; preset-background-last',
        }),
        selectedSwatchClassName: owned('preset-radio', 'ColorPicker', 'hozoSelectedSwatchStyle', {
          gate: 'first-valid-matching-preset',
          composition: 'classes/callback/style; preset-background-last',
          state: true,
        }),
        eyeDropperClassName: {
          lowering: 'web-only',
          owner: 'web-eyedropper',
          gate: 'Web only',
          composition: 'no Native consumer',
          reason: 'React Native has no eyedropper; the prop remains accepted but unused.',
        },
      },
    },
  ),
  // #3004: `@hozo/ui`'s table header draws it; no prepared carrier yet.
  SortButton: formSlots('className', '', {
    className: { owner: 'sort-button', gate: 'always', composition: 'classes; split-box-text' },
  }),
  // #2929: no prepared carrier yet, as ContextMenu. On Native each slot is
  // resolved at runtime from its classes, the buttons' with a button's facts.
  AlertDialog: formSlots(
    'className scrimClassName panelClassName titleClassName descriptionClassName actionsClassName confirmClassName cancelClassName',
    '',
    {
      className: {
        owner: 'alert-dialog-layer',
        gate: 'open',
        composition: 'classes',
      },
      scrimClassName: {
        owner: 'alert-dialog-scrim',
        gate: 'open',
        composition: 'classes',
      },
      panelClassName: {
        owner: 'alert-dialog-panel',
        gate: 'open',
        composition: 'classes; split-box-text',
      },
      titleClassName: {
        owner: 'alert-dialog-title',
        gate: 'open',
        composition: 'panel-text inheritance; classes',
      },
      descriptionClassName: {
        owner: 'alert-dialog-description',
        gate: 'open',
        composition: 'panel-text inheritance; classes',
      },
      actionsClassName: {
        owner: 'alert-dialog-actions',
        gate: 'open',
        composition: 'classes',
      },
      confirmClassName: {
        owner: 'alert-dialog-confirm-button',
        gate: 'open',
        composition: 'panel-text inheritance; classes; split-box-text',
      },
      cancelClassName: {
        owner: 'alert-dialog-cancel-button',
        gate: 'open',
        composition: 'panel-text inheritance; classes; split-box-text',
      },
    },
  ),
  // #2657: no prepared carrier yet. On Native each slot is resolved at
  // runtime from its classes with the menu item's facts, as Menu's are.
  Carousel: formSlots(
    'className controlsClassName controlClassName positionClassName slideClassName pickerClassName pickerItemClassName currentPickerItemClassName',
    'className',
    {
      className: {
        owner: 'carousel-section',
        gate: 'always',
        composition: 'classes/explicit-style; split-box-text',
      },
      controlsClassName: {
        owner: 'carousel-controls-row',
        gate: 'always',
        composition: 'classes/explicit-style; split-box',
      },
      controlClassName: {
        owner: 'carousel-previous-next-button',
        gate: 'previous-and-next',
        composition: 'root-text inheritance; classes/explicit-style; split-box-text',
      },
      positionClassName: {
        owner: 'carousel-position',
        gate: 'always',
        composition: 'root-text inheritance; classes/explicit-style; split-box-text',
      },
      slideClassName: {
        owner: 'carousel-slide',
        gate: 'each-slide',
        composition: 'classes/explicit-style; split-box',
      },
      pickerClassName: {
        owner: 'carousel-picker-row',
        gate: 'picker-and-more-than-one-slide',
        composition: 'classes/explicit-style; split-box',
      },
      pickerItemClassName: {
        owner: 'carousel-picker-button',
        gate: 'each-slide-with-picker',
        composition: 'classes/explicit-style; split-box',
      },
      currentPickerItemClassName: {
        owner: 'carousel-picker-button',
        gate: 'current-slide-with-picker',
        composition: 'after-item classes; split-box',
      },
    },
  ),
  // #2932: no prepared carrier yet, as AlertDialog.
  CheckboxGroup: formSlots(
    'className labelClassName descriptionClassName errorClassName optionClassName listClassName',
    '',
    {
      className: {
        owner: 'checkbox-group-root',
        gate: 'always',
        composition: 'classes',
      },
      labelClassName: {
        owner: 'checkbox-group-label',
        gate: 'always',
        composition: 'classes',
      },
      descriptionClassName: {
        owner: 'checkbox-group-description',
        gate: 'description-present',
        composition: 'classes',
      },
      errorClassName: {
        owner: 'checkbox-group-error',
        gate: 'error-present',
        composition: 'classes',
      },
      optionClassName: {
        owner: 'checkbox-group-option',
        gate: 'always',
        composition: 'classes; split-box-text',
      },
      listClassName: {
        owner: 'checkbox-group-list',
        gate: 'always',
        composition: 'classes',
      },
    },
  ),
  // #2933: no prepared carrier yet, as AlertDialog.
  Select: formSlots(
    'className valueClassName placeholderClassName indicatorClassName listClassName groupClassName groupLabelClassName optionClassName activeOptionClassName optionTextClassName descriptionClassName sheetRootClassName scrimClassName sheetClassName',
    '',
    {
      className: {
        owner: 'select-field',
        gate: 'always',
        composition: 'classes',
      },
      valueClassName: {
        owner: 'select-value',
        gate: 'value-present',
        composition: 'classes',
      },
      placeholderClassName: {
        owner: 'select-value',
        gate: 'value-absent',
        composition: 'classes',
      },
      indicatorClassName: {
        owner: 'select-indicator',
        gate: 'always',
        composition: 'classes',
      },
      listClassName: {
        owner: 'select-list',
        gate: 'web-open',
        composition: 'classes',
      },
      groupClassName: {
        owner: 'select-group',
        gate: 'open',
        composition: 'classes',
      },
      groupLabelClassName: {
        owner: 'select-group-label',
        gate: 'open',
        composition: 'classes',
      },
      optionClassName: {
        owner: 'select-option',
        gate: 'open',
        composition: 'classes',
      },
      activeOptionClassName: {
        owner: 'select-option-active',
        gate: 'web-open',
        composition: 'classes',
      },
      optionTextClassName: {
        owner: 'select-option-text',
        gate: 'open',
        composition: 'classes',
      },
      descriptionClassName: {
        owner: 'select-option-description',
        gate: 'description-present',
        composition: 'classes',
      },
      sheetRootClassName: {
        owner: 'select-sheet-root',
        gate: 'native-open',
        composition: 'classes',
      },
      scrimClassName: {
        owner: 'select-sheet-scrim',
        gate: 'native-open',
        composition: 'classes',
      },
      sheetClassName: {
        owner: 'select-sheet',
        gate: 'native-open',
        composition: 'classes',
      },
    },
  ),
  ContextMenu: formSlots('className menuClassName itemClassName', 'className', {
    className: {
      owner: 'context-menu-region',
      gate: 'always',
      composition: 'classes/explicit-style; split-box-text',
    },
    menuClassName: {
      owner: 'context-menu-menu',
      gate: 'when-open',
      composition: 'root-text inheritance; classes/explicit-style; split-box-text',
    },
    itemClassName: {
      owner: 'context-menu-item',
      gate: 'each-item-when-open',
      composition: 'root/menu-text inheritance; classes/explicit-style; split-box-text',
    },
  }),
  Combobox: [
    ...slots('className inputClassName listClassName optionClassName', {
      secondary: true,
      overrides: {
        className: {
          owner: 'non-control-wrapper-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'always',
          composition: 'classes/explicit-style; split-box-text inheritance',
        },
        inputClassName: {
          ...owned('real-combobox-input', 'ComboboxInput', 'hozoInputStyle', {
            pointer: false,
            composition: 'root-text inheritance; classes/callback/explicit-style',
          }),
          placeholderColorProp: 'hozoInputPlaceholderTextColor',
        },
        listClassName: {
          owner: 'non-control-listbox-div',
          scrollYProp: 'hozoListScrollY',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'popup-open',
          composition: 'root-text inheritance; classes/explicit-style; split-box-text',
        },
        optionClassName: owned('option-div', 'ListOption', 'hozoOptionStyle', {
          focus: false,
          gate: 'each-filtered-option',
          composition:
            'root/list-text inheritance; classes/callback/explicit-style; split-box-text',
        }),
      },
    }),
    ...formSlots('emptyClassName', '', {
      emptyClassName: {
        owner: 'combobox-empty-message',
        gate: 'popup-open-and-nothing-matches',
        composition: 'root/list-text inheritance; classes; split-box-text',
      },
    }),
    // #3003, with `multiple`: no prepared carrier yet, as AlertDialog.
    ...formSlots('chosenClassName chosenItemClassName removeClassName activeOptionClassName', '', {
      chosenClassName: {
        owner: 'combobox-chosen-list',
        gate: 'multiple-and-chosen',
        composition: 'classes; split-box',
      },
      chosenItemClassName: {
        owner: 'combobox-chosen-item',
        gate: 'each-chosen',
        composition: 'root-text inheritance; classes; split-box-text',
      },
      removeClassName: {
        owner: 'combobox-remove-button',
        gate: 'each-chosen-enabled',
        composition: 'root/item-text inheritance; classes; split-box-text',
      },
      activeOptionClassName: {
        owner: 'option-div',
        gate: 'multiple-and-active',
        composition: 'after the option classes; split-box-text',
      },
    }),
  ],
  CommandPalette: slots(
    'className scrimClassName panelClassName inputClassName listClassName groupHeadingClassName itemClassName activeItemClassName detailClassName shortcutClassName emptyClassName',
    {
      secondary: true,
      overrides: {
        className: {
          owner: 'non-control-overlay-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'open',
          composition: 'fill-geometry; classes/explicit-style; split-box-text inheritance',
        },
        scrimClassName: {
          owner: 'non-control-scrim-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'open',
          composition: 'fill-absolute; classes/explicit-style',
        },
        panelClassName: {
          owner: 'non-control-dialog-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'open',
          composition: 'root-text inheritance; classes/explicit-style; split-box-text',
        },
        inputClassName: {
          ...owned('real-search-input', 'CommandInput', 'hozoInputStyle', {
            pointer: false,
            composition: 'panel-text inheritance; classes/callback/explicit-style',
          }),
          placeholderColorProp: 'hozoInputPlaceholderTextColor',
        },
        listClassName: {
          owner: 'non-control-listbox-div',
          scrollYProp: 'hozoListScrollY',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'open',
          composition: 'classes/explicit-style; scroll-y container',
        },
        groupHeadingClassName: {
          owner: 'non-control-group-heading-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'each-ranked-named-group',
          composition: 'root/panel text inheritance; classes/explicit-style',
        },
        detailClassName: {
          owner: 'non-control-detail-span',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'ranked-command-with-detail',
          composition: 'root/panel/option text inheritance; classes/explicit-style; split-box-text',
        },
        shortcutClassName: {
          owner: 'non-control-shortcut-span',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'ranked-command-with-shortcut',
          composition: 'root/panel/option text inheritance; classes/explicit-style; split-box-text',
        },
        emptyClassName: {
          owner: 'non-control-empty-div',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'no-ranked-commands',
          composition: 'root/panel text inheritance; classes/explicit-style',
        },
        itemClassName: owned('option-div', 'CommandPalette', 'hozoItemStyle', { focus: false }),
        activeItemClassName: owned('option-div', 'CommandPalette', 'hozoActiveItemStyle', {
          focus: false,
          gate: 'current-filtered-enabled-command',
          state: true,
        }),
      },
    },
  ),
  Dialog: slots('className scrimClassName', {
    secondary: true,
    overrides: {
      className: {
        owner: 'non-control-dialog',
        scrollYProp: 'hozoScrollY',
        backdropStyleProp: 'hozoBackdropStyle',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'open',
        composition: 'classes/explicit-style; split-box-text; scroll-y and backdrop layers',
      },
      scrimClassName: {
        owner: 'non-control-scrim-div',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'open',
        composition: 'fill-window; classes/explicit-style',
      },
    },
  }),
  Drawer: slots('className scrimClassName panelClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'drawer-root',
        gate: 'open',
        composition: 'prepared-owner-contract',
      },
      scrimClassName: {
        owner: 'drawer-scrim',
        gate: 'open',
        composition: 'prepared-owner-contract',
      },
      panelClassName: {
        owner: 'drawer-panel',
        gate: 'open',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
  Listbox: slots('className optionClassName', {
    secondary: true,
    overrides: {
      className: {
        owner: 'non-control-listbox-div',
        scrollYProp: 'hozoScrollY',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'always',
        composition: 'classes/explicit-style; split-box-text inheritance',
      },
      optionClassName: owned('option-div', 'ListOption', 'hozoOptionStyle', {
        gate: 'each-option',
        composition: 'root-text inheritance; classes/callback/explicit-style; split-box-text',
      }),
    },
  }),
  Menu: slots('className triggerClassName menuClassName itemClassName', {
    secondary: true,
    overrides: {
      className: {
        owner: 'non-control-wrapper-div',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'always',
        composition: 'classes/explicit-style; split-box-text inheritance',
      },
      triggerClassName: owned('enabled-trigger-button', 'MenuTrigger', 'hozoTriggerStyle', {
        composition: 'root-text inheritance; classes/callback/explicit-style; split-box-text',
      }),
      menuClassName: {
        owner: 'non-control-menu-div',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'popup-visible',
        composition: 'root-text inheritance; classes/explicit-style; split-box-text',
      },
      itemClassName: owned('action-div', 'MenuItem', 'hozoItemStyle', {
        gate: 'each-visible-item',
        composition: 'root/menu-text inheritance; classes/callback/explicit-style; split-box-text',
      }),
    },
  }),
  OtpInput: slots(
    'className cellClassName activeCellClassName filledCellClassName inputClassName',
    {
      secondary: true,
      overrides: {
        className: {
          owner: 'wrapper-div',
          profile: 'OtpDecoration',
          gate: 'always',
          composition: 'classes/style; split-box-text',
        },
        cellClassName: {
          owner: 'decorative-cell',
          profile: 'OtpDecoration',
          gate: 'each-cell',
          composition: 'base-cell; active-slot; filled-slot',
        },
        activeCellClassName: {
          owner: 'decorative-cell',
          profile: 'OtpDecoration',
          gate: 'active-insertion-cell',
          composition: 'after base-cell; before filled-slot',
          state: true,
        },
        filledCellClassName: {
          owner: 'decorative-cell',
          profile: 'OtpDecoration',
          gate: 'filled-cell',
          composition: 'after base-cell and active-slot',
          state: true,
        },
        inputClassName: owned('real-input', 'TextInput', 'hozoInputStyle', {
          pointer: false,
          composition: 'classes/callback/style; transparent-input/fixed-overlay-geometry',
        }),
      },
    },
  ),
  Pagination: slots(
    'className itemClassName currentItemClassName disabledItemClassName ellipsisClassName',
    {
      secondary: true,
      overrides: {
        className: {
          owner: 'non-control-list-ul',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'always',
          composition: 'classes/explicit-style; split-box-text inheritance',
        },
        ellipsisClassName: {
          owner: 'non-control-ellipsis-li',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'each-pagination-gap',
          composition: 'row-text inheritance; classes/explicit-style; split-box-text',
        },
        itemClassName: owned('page-button-or-link', 'Pagination', 'hozoItemStyle'),
        currentItemClassName: owned('page-button-or-link', 'Pagination', 'hozoCurrentItemStyle', {
          gate: 'current-page',
          state: true,
        }),
        disabledItemClassName: owned('page-button-or-link', 'Pagination', 'hozoDisabledItemStyle', {
          gate: 'disabled-boundary',
          state: true,
        }),
      },
    },
  ),
  Popover: slots('className triggerClassName panelClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'popover-root',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      triggerClassName: {
        owner: 'popover-trigger',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
      panelClassName: {
        owner: 'popover-panel',
        gate: 'open',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
  RadioGroup: slots('className optionClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'radio-group-root',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      optionClassName: {
        owner: 'radio-group-option',
        gate: 'each-option',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
  Slider: slots('className thumbClassName fillClassName railClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'slider-root',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      thumbClassName: {
        owner: 'slider-thumb',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      fillClassName: {
        owner: 'slider-fill',
        gate: 'fill-styled',
        composition: 'prepared-owner-contract',
      },
      railClassName: {
        owner: 'slider-rail',
        gate: 'rail-styled',
        composition: 'prepared-owner-contract',
      },
    },
  }),
  Stepper: slots(
    'className stepClassName completedStepClassName currentStepClassName errorStepClassName indicatorClassName completedIndicatorClassName currentIndicatorClassName errorIndicatorClassName descriptionClassName',
    {
      secondary: true,
      overrides: {
        className: {
          owner: 'non-control-list-ol',
          profile: 'NonControl',
          events: 'unavailable',
          gate: 'always',
          composition: 'classes/explicit-style; split-box-text inheritance',
        },
        ...Object.fromEntries(
          ['step', 'completedStep', 'currentStep', 'errorStep'].map((name) => [
            `${name}ClassName`,
            owned(
              'step-button-or-descriptive-row',
              'Stepper',
              `hozo${name[0].toUpperCase()}${name.slice(1)}Style`,
              {
                optionalOwner: 'onStepPress',
                gate: name === 'step' ? 'always' : name.replace('Step', ''),
                state: name !== 'step',
              },
            ),
          ]),
        ),
        ...Object.fromEntries(
          [
            'indicator',
            'completedIndicator',
            'currentIndicator',
            'errorIndicator',
            'description',
          ].map((name) => [
            `${name}ClassName`,
            {
              owner:
                name === 'description'
                  ? 'non-control-description-span'
                  : 'non-control-indicator-span',
              profile: 'NonControl',
              events: 'unavailable',
              gate:
                name === 'description'
                  ? 'nonempty-description'
                  : name === 'indicator'
                    ? 'each-step'
                    : name.replace('Indicator', ''),
              composition:
                'list/step text inheritance; base classes/style; status classes/style; split-box-text',
              ...(name !== 'description' && name !== 'indicator' && { state: true }),
            },
          ]),
        ),
      },
    },
  ),
  Switch: slots('className', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'switch-root',
        gate: 'always',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
  Tabs: slots('className tabListClassName tabClassName panelClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'tabs-root',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      tabListClassName: {
        owner: 'tabs-tab-list',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      tabClassName: {
        owner: 'tabs-tab',
        gate: 'each-tab',
        composition: 'prepared-owner-contract; split-box-text',
      },
      panelClassName: {
        owner: 'tabs-panel',
        gate: 'active-panel',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
  // #2657: no prepared carrier yet. On Native every slot is resolved at
  // runtime from its classes, and a toast's text styles move onto its Text.
  ToastViewport: formSlots(
    'className toastClassName dangerToastClassName messageClassName actionClassName dismissClassName',
    'className',
    {
      className: {
        owner: 'toast-viewport-list',
        gate: 'when-nonempty',
        composition: 'classes/explicit-style',
      },
      toastClassName: {
        owner: 'toast-item',
        gate: 'each-toast',
        composition: 'classes/explicit-style; split-box-text',
      },
      dangerToastClassName: {
        owner: 'toast-item-danger',
        gate: 'each-danger-toast',
        composition: 'classes/explicit-style; split-box-text',
      },
      messageClassName: {
        owner: 'toast-message',
        gate: 'each-toast',
        composition: 'root-text inheritance; classes/explicit-style',
      },
      actionClassName: {
        owner: 'toast-action-button',
        gate: 'each-toast-with-action',
        composition: 'root-text inheritance; classes/explicit-style; split-box-text',
      },
      dismissClassName: {
        owner: 'toast-dismiss-button',
        gate: 'each-toast',
        composition: 'root-text inheritance; classes/explicit-style; split-box-text',
      },
    },
  ),
  Toolbar: slots('className', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'toolbar-root',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
    },
  }),
  Tooltip: slots('className', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'tooltip-root',
        gate: 'when-open',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
  Tree: slots('className rowClassName', {
    overrides: {
      className: {
        lowering: 'component-managed',
        owner: 'tree-root',
        gate: 'always',
        composition: 'prepared-owner-contract',
      },
      rowClassName: {
        owner: 'tree-row',
        gate: 'each-visible-row',
        composition: 'prepared-owner-contract; split-box-text',
      },
    },
  }),
}

const calendarDayFacts = [
  'aria-selected',
  'aria-disabled',
  'data-hozo-outside',
  'data-hozo-disabled',
  'data-hozo-range-start',
  'data-hozo-range-end',
  'data-hozo-in-range',
]

function datePickerContracts(component, rootProp, { includeDone = false } = {}) {
  const rows = [
    {
      owner: `${component}.root`,
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: rootProp, webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: `${component}.trigger`,
      classProp: 'triggerClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTriggerStyle', webClassProp: 'triggerClassName' },
      authoredStyles: [
        { prop: 'triggerStyle', order: 0 },
        { prop: 'triggerTextStyle', order: 1 },
      ],
      shapes: [
        {
          id: 'trigger',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled', 'aria-expanded'], splitText: true },
        },
      ],
    },
    {
      owner: `${component}.dialog`,
      classProp: 'dialogClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoDialogStyle', webClassProp: 'dialogClassName' },
      authoredStyles: [{ prop: 'dialogStyle', order: 0 }],
      shapes: [
        {
          id: 'dialog',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: `${component}.calendar`,
      classProp: 'calendarClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoCalendarStyle', webClassProp: 'calendarClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'calendar',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: `${component}.header`,
      classProp: 'headerClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoHeaderStyle', webClassProp: 'headerClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'header',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: `${component}.grid`,
      classProp: 'gridClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoGridStyle', webClassProp: 'gridClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'grid',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'table',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: `${component}.monthButton`,
      classProp: 'monthButtonClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoMonthButtonStyle', webClassProp: 'monthButtonClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'monthButton',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled'], splitText: true },
        },
      ],
    },
    {
      owner: `${component}.day`,
      classProp: 'dayClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoDayStyle', webClassProp: 'dayClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'day',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'td',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: [...calendarDayFacts], splitText: true },
        },
      ],
    },
  ]
  if (includeDone) {
    rows.push({
      owner: `${component}.done`,
      classProp: 'doneClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoDoneStyle', webClassProp: 'doneClassName' },
      authoredStyles: [
        { prop: 'doneStyle', order: 0 },
        { prop: 'doneTextStyle', order: 1 },
      ],
      shapes: [
        {
          id: 'done',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: [], splitText: true },
        },
      ],
    })
  }
  return rows
}

// `@hozo/semantics` components the compiler lowers with class lists of their
// own. Kept apart from `components`, which is `@hozo/patterns`' public slot
// inventory and is checked against that package's exports as a whole; these
// are checked against `@hozo/semantics`' by name. The Rust outputs read both.
export const semanticComponents = {
  Breadcrumb: slots('className linkClassName', {
    secondary: true,
    overrides: {
      className: {
        owner: 'non-control-nav',
        profile: 'NonControl',
        events: 'unavailable',
        gate: 'always',
        composition: 'classes/explicit-style; split-box-text inheritance',
      },
      linkClassName: owned('ancestor-link', 'BreadcrumbLink', 'hozoLinkStyle', {
        gate: 'each-ancestor',
      }),
    },
  }),
}

function datePickerPublications(component, { includeDone = false } = {}) {
  const parts = ['root', 'trigger', 'dialog', 'calendar', 'header', 'grid', 'monthButton', 'day']
  if (includeDone) parts.push('done')
  return parts.map((part) => ({
    owner: `${component}.${part}`,
    package: '@hozo/form',
    exports: [component, `Hozo${component}`],
  }))
}

// An element that React Native has too, and whose component resolves the class
// string there as it draws. It takes no prepared style, so the contract is for
// the Web, and for telling React Native where a wrapper's caller begins (#3090).
function resolvedWhereDrawn(owner, classProp, nativeHost, webHost, { state = false } = {}) {
  return {
    owner,
    classProp,
    ...(state && { state }),
    audit: 'audited',
    bindings: ['present'],
    abi: { nativePreparedProp: null, webClassProp: classProp },
    authoredStyles: [],
    shapes: [
      {
        id: owner.split('.')[1],
        when: { eq: ['present', true] },
        nativeHost,
        webHost,
        events: webHost === 'button' ? ['pressed', 'hovered', 'focused', 'focusVisible'] : [],
      },
    ],
  }
}

// RFC010 shadow only: not a Primitive mapping or audited profile.
// Replaces the handle spike's hand-written test JSON. A host-audit declaration
// requires the independent CI proof; it does not authorize adapter rollout.
export const ownerShadow = {
  schema: 'rfc010-owner-shadow-0',
  contracts: [
    {
      owner: 'BottomSheet.handle',
      classProp: 'handleClassName',
      audit: 'audited',
      // A closed iOS Modal / exiting Web presence may still paint the owner.
      // `present` is actual rendered lifetime, not the author's `open` request.
      bindings: ['present', 'resizable'],
      abi: {
        nativePreparedProp: 'hozoHandleStyle',
        webClassProp: 'handleClassName',
        nativePartial: { prop: 'hozoInteractiveHandleStyle', shape: 'resizable' },
      },
      authoredStyles: [{ prop: 'handleStyle', order: 0 }],
      shapes: [
        {
          id: 'resizable',
          when: { all: [{ eq: ['present', true] }, { eq: ['resizable', true] }] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: [], splitText: false },
        },
        {
          id: 'decorative',
          when: { all: [{ eq: ['present', true] }, { eq: ['resizable', false] }] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Tabs.Tab',
      classProp: 'tabClassName',
      audit: 'audited',
      // Each existing tab supplies its own live snapshot to this one recipe.
      // splitText styles owned primitive/transparent-container labels, not
      // opaque ReactNode descendants. This is a host/ABI, not inheritance audit.
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTabStyle', webClassProp: 'tabClassName' },
      authoredStyles: [{ prop: 'tabStyle', order: 0 }],
      shapes: [
        {
          id: 'tab',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled', 'aria-selected', 'aria-disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'Toolbar.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoToolbarStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Drawer.scrim',
      classProp: 'scrimClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoScrimStyle', webClassProp: 'scrimClassName' },
      authoredStyles: [{ prop: 'scrimStyle', order: 0 }],
      shapes: [
        {
          id: 'scrim',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Drawer.panel',
      classProp: 'panelClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPanelStyle', webClassProp: 'panelClassName' },
      authoredStyles: [{ prop: 'panelStyle', order: 0 }],
      shapes: [
        {
          id: 'panel',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Popover.trigger',
      classProp: 'triggerClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTriggerStyle', webClassProp: 'triggerClassName' },
      authoredStyles: [{ prop: 'triggerStyle', order: 0 }],
      shapes: [
        {
          id: 'trigger',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled', 'aria-expanded', 'data-hozo-disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'Popover.panel',
      classProp: 'panelClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPanelStyle', webClassProp: 'panelClassName' },
      authoredStyles: [{ prop: 'panelStyle', order: 0 }],
      shapes: [
        {
          id: 'panel',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'RadioGroup.option',
      classProp: 'optionClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoOptionStyle', webClassProp: 'optionClassName' },
      authoredStyles: [{ prop: 'optionStyle', order: 0 }],
      shapes: [
        {
          id: 'option',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'div',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['aria-checked', 'aria-disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'Tree.row',
      classProp: 'rowClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoRowStyle', webClassProp: 'rowClassName' },
      authoredStyles: [{ prop: 'rowStyle', order: 0 }],
      shapes: [
        {
          id: 'row',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'div',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['aria-selected', 'aria-expanded', 'aria-disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'Splitter.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSplitterStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'handle',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: ['hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['data-dragging', 'data-collapsed'], splitText: false },
        },
      ],
    },
    {
      owner: 'ResizablePane.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoResizablePaneStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'ResizablePane.pane',
      classProp: 'paneClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPaneStyle', webClassProp: 'paneClassName' },
      authoredStyles: [{ prop: 'paneStyle', order: 0 }],
      shapes: [
        {
          id: 'pane',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'section',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'ResizablePane.handle',
      classProp: 'handleClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoHandleStyle', webClassProp: 'handleClassName' },
      authoredStyles: [{ prop: 'handleStyle', order: 0 }],
      shapes: [
        {
          id: 'handle',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: ['hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['data-dragging', 'data-collapsed'], splitText: false },
        },
      ],
    },
    {
      owner: 'Slider.thumb',
      classProp: 'thumbClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSliderThumbStyle', webClassProp: 'thumbClassName' },
      authoredStyles: [{ prop: 'thumbStyle', order: 0 }],
      shapes: [
        {
          id: 'thumb',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: ['focused', 'focusVisible'],
          inputs: { facts: ['aria-disabled'], splitText: false },
        },
      ],
    },
    {
      owner: 'Slider.fill',
      classProp: 'fillClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoFillStyle', webClassProp: 'fillClassName' },
      authoredStyles: [{ prop: 'fillStyle', order: 0 }],
      shapes: [
        {
          id: 'fill',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Slider.rail',
      classProp: 'railClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoRailStyle', webClassProp: 'railClassName' },
      authoredStyles: [{ prop: 'railStyle', order: 0 }],
      shapes: [
        {
          id: 'rail',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Accordion.section',
      classProp: 'sectionClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSectionStyle', webClassProp: 'sectionClassName' },
      authoredStyles: [{ prop: 'sectionStyle', order: 0 }],
      shapes: [
        {
          id: 'section',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Accordion.heading',
      classProp: 'headingClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoHeadingStyle', webClassProp: 'headingClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'heading',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'heading',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Accordion.trigger',
      classProp: 'triggerClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTriggerStyle', webClassProp: 'triggerClassName' },
      authoredStyles: [
        { prop: 'triggerStyle', order: 0 },
        { prop: 'triggerTextStyle', order: 1 },
      ],
      shapes: [
        {
          id: 'trigger',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: {
            facts: [
              'disabled',
              'aria-expanded',
              'data-hozo-disabled',
              'data-hozo-state=open',
              'data-hozo-state=closed',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'Accordion.panel',
      classProp: 'panelClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPanelStyle', webClassProp: 'panelClassName' },
      authoredStyles: [{ prop: 'panelStyle', order: 0 }],
      shapes: [
        {
          id: 'panel',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: {
            facts: ['data-hozo-state=open', 'data-hozo-state=closed'],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'Accordion.panelContent',
      classProp: 'panelContentClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPanelContentStyle', webClassProp: 'panelContentClassName' },
      authoredStyles: [{ prop: 'panelContentStyle', order: 0 }],
      shapes: [
        {
          id: 'panelContent',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Tabs.tabList',
      classProp: 'tabListClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTabListStyle', webClassProp: 'tabListClassName' },
      authoredStyles: [{ prop: 'tabListStyle', order: 0 }],
      shapes: [
        {
          id: 'tabList',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Tabs.panel',
      classProp: 'panelClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPanelStyle', webClassProp: 'panelClassName' },
      authoredStyles: [{ prop: 'panelStyle', order: 0 }],
      shapes: [
        {
          id: 'panel',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'BottomSheet.scrim',
      classProp: 'scrimClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoScrimStyle', webClassProp: 'scrimClassName' },
      authoredStyles: [{ prop: 'scrimStyle', order: 0 }],
      shapes: [
        {
          id: 'scrim',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'BottomSheet.sheet',
      classProp: 'sheetClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSheetStyle', webClassProp: 'sheetClassName' },
      authoredStyles: [{ prop: 'sheetStyle', order: 0 }],
      shapes: [
        {
          id: 'sheet',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'BottomSheet.handleBar',
      classProp: 'handleBarClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoHandleBarStyle', webClassProp: 'handleBarClassName' },
      authoredStyles: [{ prop: 'handleBarStyle', order: 0 }],
      shapes: [
        {
          id: 'handleBar',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'span',
          events: [],
        },
      ],
    },
    {
      owner: 'CodeBlock.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoCodeBlockStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'figure',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'CodeBlock.line',
      classProp: 'lineClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoLineStyle', webClassProp: 'lineClassName' },
      authoredStyles: [{ prop: 'lineStyle', order: 0 }],
      shapes: [
        {
          id: 'line',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'span',
          events: [],
          inputs: {
            facts: [
              'data-code-mark',
              'data-code-mark=ins',
              'data-code-mark=del',
              'data-code-mark=mark',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'CodeBlock.gutter',
      classProp: 'gutterClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoGutterStyle', webClassProp: 'gutterClassName' },
      authoredStyles: [{ prop: 'gutterStyle', order: 0 }],
      shapes: [
        {
          id: 'gutter',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'span',
          events: [],
          inputs: {
            facts: [
              'data-code-mark',
              'data-code-mark=ins',
              'data-code-mark=del',
              'data-code-mark=mark',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'CodeBlock.ins',
      classProp: 'insClassName',
      state: true,
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoInsStyle', webClassProp: 'insClassName' },
      authoredStyles: [{ prop: 'insStyle', order: 0 }],
      shapes: [
        {
          id: 'ins',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'span',
          events: [],
          inputs: {
            facts: [
              'data-code-mark',
              'data-code-mark=ins',
              'data-code-mark=del',
              'data-code-mark=mark',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'CodeBlock.del',
      classProp: 'delClassName',
      state: true,
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoDelStyle', webClassProp: 'delClassName' },
      authoredStyles: [{ prop: 'delStyle', order: 0 }],
      shapes: [
        {
          id: 'del',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'span',
          events: [],
          inputs: {
            facts: [
              'data-code-mark',
              'data-code-mark=ins',
              'data-code-mark=del',
              'data-code-mark=mark',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'CodeBlock.mark',
      classProp: 'markClassName',
      state: true,
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoMarkStyle', webClassProp: 'markClassName' },
      authoredStyles: [{ prop: 'markStyle', order: 0 }],
      shapes: [
        {
          id: 'mark',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'span',
          events: [],
          inputs: {
            facts: [
              'data-code-mark',
              'data-code-mark=ins',
              'data-code-mark=del',
              'data-code-mark=mark',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'CodeBlock.copy',
      classProp: 'copyClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoCopyStyle', webClassProp: 'copyClassName' },
      authoredStyles: [{ prop: 'copyStyle', order: 0 }],
      shapes: [
        {
          id: 'copy',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'CodeBlock.caption',
      classProp: 'captionClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoCaptionStyle', webClassProp: 'captionClassName' },
      authoredStyles: [{ prop: 'captionStyle', order: 0 }],
      shapes: [
        {
          id: 'caption',
          when: { eq: ['present', true] },
          nativeHost: 'Text',
          webHost: 'figcaption',
          events: [],
        },
      ],
    },
    {
      owner: 'Checkbox.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoCheckboxStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: {
            facts: [
              'disabled',
              'aria-checked',
              'data-hozo-disabled',
              'data-hozo-state=checked',
              'data-hozo-state=unchecked',
              'data-hozo-state=mixed',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'Switch.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSwitchStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: {
            facts: [
              'disabled',
              'aria-checked',
              'data-hozo-disabled',
              'data-hozo-state=checked',
              'data-hozo-state=unchecked',
            ],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'Alert.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoAlertStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Tooltip.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTooltipStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Accordion.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoAccordionStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'BottomSheet.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoBottomSheetStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Drawer.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoDrawerStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Popover.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPopoverStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'RadioGroup.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoRadioGroupStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Slider.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSliderStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Tabs.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTabsStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Tree.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTreeStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Form.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoFormStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'form',
          events: [],
        },
      ],
    },
    {
      owner: 'SubmitButton.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSubmitButtonStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'FileDropzone.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoFileDropzoneStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'FileDropzone.active',
      classProp: 'activeClassName',
      state: true,
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: null, webClassProp: 'activeClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'active',
          when: { eq: ['present', true] },
          nativeHost: null,
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
        },
      ],
    },
    {
      owner: 'Field.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoFieldStyle', webClassProp: 'className' },
      authoredStyles: [],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'Field.label',
      classProp: 'labelClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoLabelStyle', webClassProp: 'labelClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'label',
          when: { eq: ['present', true] },
          nativeHost: 'Text',
          webHost: 'label',
          events: [],
        },
      ],
    },
    {
      owner: 'Field.required',
      classProp: 'requiredClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoRequiredStyle', webClassProp: 'requiredClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'required',
          when: { eq: ['present', true] },
          nativeHost: 'Text',
          webHost: 'span',
          events: [],
        },
      ],
    },
    {
      owner: 'Field.description',
      classProp: 'descriptionClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoDescriptionStyle', webClassProp: 'descriptionClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'description',
          when: { eq: ['present', true] },
          nativeHost: 'Text',
          webHost: 'span',
          events: [],
        },
      ],
    },
    {
      owner: 'Field.error',
      classProp: 'errorClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoErrorStyle', webClassProp: 'errorClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'error',
          when: { eq: ['present', true] },
          nativeHost: 'Text',
          webHost: 'span',
          events: [],
        },
      ],
    },
    {
      owner: 'TextArea.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTextAreaStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
        },
      ],
    },
    {
      owner: 'TextArea.field',
      classProp: 'fieldClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoFieldStyle', webClassProp: 'fieldClassName' },
      authoredStyles: [{ prop: 'fieldStyle', order: 0 }],
      shapes: [
        {
          id: 'field',
          when: { eq: ['present', true] },
          nativeHost: 'TextInput',
          webHost: 'textarea',
          events: ['focused', 'focusVisible'],
          inputs: {
            facts: ['disabled', 'readOnly', 'aria-invalid', 'aria-required'],
            splitText: false,
          },
        },
      ],
    },
    {
      owner: 'TextArea.count',
      classProp: 'countClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoCountStyle', webClassProp: 'countClassName' },
      authoredStyles: [{ prop: 'countStyle', order: 0 }],
      shapes: [
        {
          id: 'count',
          when: { eq: ['present', true] },
          nativeHost: 'Text',
          webHost: 'span',
          events: [],
        },
      ],
    },
    {
      owner: 'NativeSelect.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSelectStyle', webClassProp: 'className' },
      authoredStyles: [
        { prop: 'style', order: 0 },
        { prop: 'textStyle', order: 1 },
      ],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'select',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: {
            facts: ['disabled', 'aria-invalid', 'aria-required'],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'NativeSelect.indicator',
      classProp: 'indicatorClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoIndicatorStyle', webClassProp: null },
      authoredStyles: [],
      shapes: [
        {
          id: 'indicator',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: null,
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: {
            facts: ['disabled', 'aria-invalid', 'aria-required'],
            splitText: false,
          },
        },
      ],
    },
    {
      owner: 'NativeSelect.sheet',
      classProp: 'sheetClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoSheetStyle', webClassProp: null },
      authoredStyles: [{ prop: 'sheetStyle', order: 0 }],
      shapes: [
        {
          id: 'sheet',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: null,
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'NativeSelect.scrim',
      classProp: 'scrimClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoScrimStyle', webClassProp: null },
      authoredStyles: [{ prop: 'scrimStyle', order: 0 }],
      shapes: [
        {
          id: 'scrim',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: null,
          events: [],
        },
      ],
    },
    {
      owner: 'NativeSelect.option',
      classProp: 'optionClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoOptionStyle', webClassProp: null },
      authoredStyles: [
        { prop: 'optionStyle', order: 0 },
        { prop: 'textStyle', order: 1 },
      ],
      shapes: [
        {
          id: 'option',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: null,
          events: ['pressed'],
          inputs: {
            facts: ['disabled', 'aria-selected', 'aria-disabled'],
            splitText: true,
          },
        },
      ],
    },
    {
      owner: 'Calendar.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoCalendarStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Calendar.header',
      classProp: 'headerClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoHeaderStyle', webClassProp: 'headerClassName' },
      authoredStyles: [{ prop: 'headerStyle', order: 0 }],
      shapes: [
        {
          id: 'header',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Calendar.grid',
      classProp: 'gridClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoGridStyle', webClassProp: 'gridClassName' },
      authoredStyles: [],
      shapes: [
        {
          id: 'grid',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'table',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'Calendar.monthButton',
      classProp: 'monthButtonClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoMonthButtonStyle', webClassProp: 'monthButtonClassName' },
      authoredStyles: [{ prop: 'monthButtonStyle', order: 0 }],
      shapes: [
        {
          id: 'monthButton',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'Calendar.day',
      classProp: 'dayClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoDayStyle', webClassProp: 'dayClassName' },
      authoredStyles: [
        { prop: 'dayStyle', order: 0 },
        { prop: 'dayTextStyle', order: 1 },
      ],
      shapes: [
        {
          id: 'day',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'td',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: {
            facts: [
              'aria-selected',
              'aria-disabled',
              'data-hozo-outside',
              'data-hozo-disabled',
              'data-hozo-range-start',
              'data-hozo-range-end',
              'data-hozo-in-range',
            ],
            splitText: true,
          },
        },
      ],
    },
    ...datePickerContracts('DatePicker', 'hozoDatePickerStyle'),
    ...datePickerContracts('DateRangePicker', 'hozoDateRangePickerStyle'),
    ...datePickerContracts('DateTimePicker', 'hozoDateTimePickerStyle', { includeDone: true }),
    {
      owner: 'TimePicker.root',
      classProp: 'className',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoTimePickerStyle', webClassProp: 'className' },
      authoredStyles: [{ prop: 'style', order: 0 }],
      shapes: [
        {
          id: 'root',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'TimePicker.field',
      classProp: 'fieldClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoFieldStyle', webClassProp: 'fieldClassName' },
      authoredStyles: [{ prop: 'fieldStyle', order: 0 }],
      shapes: [
        {
          id: 'field',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: [],
          inputs: { facts: [], splitText: true },
        },
      ],
    },
    {
      owner: 'TimePicker.value',
      classProp: 'valueClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoValueStyle', webClassProp: 'valueClassName' },
      authoredStyles: [{ prop: 'fieldTextStyle', order: 0 }],
      shapes: [
        {
          id: 'value',
          when: { eq: ['present', true] },
          nativeHost: 'View',
          webHost: 'div',
          events: ['hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['aria-disabled', 'data-hozo-disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'TimePicker.period',
      classProp: 'periodClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoPeriodStyle', webClassProp: 'periodClassName' },
      authoredStyles: [
        { prop: 'fieldStyle', order: 0 },
        { prop: 'fieldTextStyle', order: 1 },
      ],
      shapes: [
        {
          id: 'period',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: { facts: ['disabled', 'data-hozo-disabled'], splitText: true },
        },
      ],
    },
    {
      owner: 'TimePicker.step',
      classProp: 'stepClassName',
      audit: 'audited',
      bindings: ['present'],
      abi: { nativePreparedProp: 'hozoStepStyle', webClassProp: 'stepClassName' },
      authoredStyles: [{ prop: 'stepStyle', order: 0 }],
      shapes: [
        {
          id: 'step',
          when: { eq: ['present', true] },
          nativeHost: 'Pressable',
          webHost: 'button',
          events: ['pressed', 'hovered', 'focused', 'focusVisible'],
          inputs: {
            facts: [
              'disabled',
              'data-hozo-step',
              'data-hozo-step=increase',
              'data-hozo-step=decrease',
              'data-hozo-disabled',
            ],
            splitText: true,
          },
        },
      ],
    },
    resolvedWhereDrawn('Carousel.root', 'className', 'View', 'section'),
    resolvedWhereDrawn('Carousel.controls', 'controlsClassName', 'View', 'div'),
    resolvedWhereDrawn('Carousel.control', 'controlClassName', 'Pressable', 'button'),
    resolvedWhereDrawn('Carousel.position', 'positionClassName', 'View', 'span'),
    resolvedWhereDrawn('Carousel.slide', 'slideClassName', 'View', 'div'),
    resolvedWhereDrawn('Carousel.picker', 'pickerClassName', 'View', 'div'),
    resolvedWhereDrawn('Carousel.pickerItem', 'pickerItemClassName', 'Pressable', 'button'),
    resolvedWhereDrawn(
      'Carousel.currentPickerItem',
      'currentPickerItemClassName',
      'Pressable',
      'button',
      { state: true },
    ),
    resolvedWhereDrawn('AlertDialog.panel', 'panelClassName', 'View', 'div'),
    resolvedWhereDrawn('CheckboxGroup.root', 'className', 'View', 'fieldset'),
    resolvedWhereDrawn('ToastViewport.root', 'className', 'View', 'ol'),
    resolvedWhereDrawn('InputGroup.root', 'className', 'Pressable', 'div'),
  ],
}

// Publication ownership is authored here beside the contract, not inferred
// from a matching component name or a facade re-export. Existence of these
// value exports is checked against each package's actual entry by the producer.
// This declaration does not certify that an alias implements the contract.
export const ownerPublications = [
  {
    owner: 'Toolbar.root',
    package: '@hozo/patterns',
    exports: ['Toolbar', 'HozoToolbar'],
  },
  {
    owner: 'BottomSheet.handle',
    package: '@hozo/patterns',
    exports: ['BottomSheet', 'HozoBottomSheet'],
  },
  {
    owner: 'Tabs.Tab',
    package: '@hozo/patterns',
    exports: ['Tabs', 'HozoTabs'],
  },
  {
    owner: 'Drawer.scrim',
    package: '@hozo/patterns',
    exports: ['Drawer', 'HozoDrawer'],
  },
  {
    owner: 'Drawer.panel',
    package: '@hozo/patterns',
    exports: ['Drawer', 'HozoDrawer'],
  },
  {
    owner: 'Popover.trigger',
    package: '@hozo/patterns',
    exports: ['Popover', 'HozoPopover'],
  },
  {
    owner: 'Popover.panel',
    package: '@hozo/patterns',
    exports: ['Popover', 'HozoPopover'],
  },
  {
    owner: 'RadioGroup.option',
    package: '@hozo/patterns',
    exports: ['RadioGroup', 'HozoRadioGroup'],
  },
  {
    owner: 'Tree.row',
    package: '@hozo/patterns',
    exports: ['Tree', 'HozoTree'],
  },
  {
    owner: 'Splitter.root',
    package: '@hozo/patterns',
    exports: ['Splitter'],
  },
  {
    owner: 'ResizablePane.root',
    package: '@hozo/patterns',
    exports: ['ResizablePane'],
  },
  {
    owner: 'ResizablePane.pane',
    package: '@hozo/patterns',
    exports: ['ResizablePane'],
  },
  {
    owner: 'ResizablePane.handle',
    package: '@hozo/patterns',
    exports: ['ResizablePane'],
  },
  {
    owner: 'Slider.thumb',
    package: '@hozo/patterns',
    exports: ['Slider', 'HozoSlider'],
  },
  {
    owner: 'Slider.fill',
    package: '@hozo/patterns',
    exports: ['Slider', 'HozoSlider'],
  },
  {
    owner: 'Slider.rail',
    package: '@hozo/patterns',
    exports: ['Slider', 'HozoSlider'],
  },
  {
    owner: 'Accordion.section',
    package: '@hozo/patterns',
    exports: ['Accordion', 'HozoAccordion'],
  },
  {
    owner: 'Accordion.heading',
    package: '@hozo/patterns',
    exports: ['Accordion', 'HozoAccordion'],
  },
  {
    owner: 'Accordion.trigger',
    package: '@hozo/patterns',
    exports: ['Accordion', 'HozoAccordion'],
  },
  {
    owner: 'Accordion.panel',
    package: '@hozo/patterns',
    exports: ['Accordion', 'HozoAccordion'],
  },
  {
    owner: 'Accordion.panelContent',
    package: '@hozo/patterns',
    exports: ['Accordion', 'HozoAccordion'],
  },
  {
    owner: 'Tabs.tabList',
    package: '@hozo/patterns',
    exports: ['Tabs', 'HozoTabs'],
  },
  {
    owner: 'Tabs.panel',
    package: '@hozo/patterns',
    exports: ['Tabs', 'HozoTabs'],
  },
  {
    owner: 'BottomSheet.scrim',
    package: '@hozo/patterns',
    exports: ['BottomSheet', 'HozoBottomSheet'],
  },
  {
    owner: 'BottomSheet.sheet',
    package: '@hozo/patterns',
    exports: ['BottomSheet', 'HozoBottomSheet'],
  },
  {
    owner: 'BottomSheet.handleBar',
    package: '@hozo/patterns',
    exports: ['BottomSheet', 'HozoBottomSheet'],
  },
  {
    owner: 'CodeBlock.root',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'CodeBlock.line',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'CodeBlock.gutter',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'CodeBlock.ins',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'CodeBlock.del',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'CodeBlock.mark',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'CodeBlock.copy',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'CodeBlock.caption',
    package: '@hozo/patterns',
    exports: ['CodeBlock'],
  },
  {
    owner: 'Checkbox.root',
    package: '@hozo/patterns',
    exports: ['Checkbox', 'HozoCheckbox'],
  },
  {
    owner: 'Switch.root',
    package: '@hozo/patterns',
    exports: ['Switch', 'HozoSwitch'],
  },
  {
    owner: 'Alert.root',
    package: '@hozo/patterns',
    exports: ['Alert', 'HozoAlert'],
  },
  {
    owner: 'Tooltip.root',
    package: '@hozo/patterns',
    exports: ['Tooltip'],
  },
  {
    owner: 'Accordion.root',
    package: '@hozo/patterns',
    exports: ['Accordion', 'HozoAccordion'],
  },
  {
    owner: 'BottomSheet.root',
    package: '@hozo/patterns',
    exports: ['BottomSheet', 'HozoBottomSheet'],
  },
  {
    owner: 'Drawer.root',
    package: '@hozo/patterns',
    exports: ['Drawer', 'HozoDrawer'],
  },
  {
    owner: 'Popover.root',
    package: '@hozo/patterns',
    exports: ['Popover', 'HozoPopover'],
  },
  {
    owner: 'RadioGroup.root',
    package: '@hozo/patterns',
    exports: ['RadioGroup', 'HozoRadioGroup'],
  },
  {
    owner: 'Slider.root',
    package: '@hozo/patterns',
    exports: ['Slider', 'HozoSlider'],
  },
  {
    owner: 'Tabs.root',
    package: '@hozo/patterns',
    exports: ['Tabs', 'HozoTabs'],
  },
  {
    owner: 'Tree.root',
    package: '@hozo/patterns',
    exports: ['Tree', 'HozoTree'],
  },
  {
    owner: 'Form.root',
    package: '@hozo/form',
    exports: ['Form', 'HozoForm'],
  },
  {
    owner: 'SubmitButton.root',
    package: '@hozo/form',
    exports: ['SubmitButton', 'HozoSubmitButton'],
  },
  {
    owner: 'FileDropzone.root',
    package: '@hozo/form',
    exports: ['FileDropzone', 'HozoFileDropzone'],
  },
  {
    owner: 'FileDropzone.active',
    package: '@hozo/form',
    exports: ['FileDropzone', 'HozoFileDropzone'],
  },
  {
    owner: 'Field.root',
    package: '@hozo/form',
    exports: ['Field', 'HozoField'],
  },
  {
    owner: 'Field.label',
    package: '@hozo/form',
    exports: ['Field', 'HozoField'],
  },
  {
    owner: 'Field.required',
    package: '@hozo/form',
    exports: ['Field', 'HozoField'],
  },
  {
    owner: 'Field.description',
    package: '@hozo/form',
    exports: ['Field', 'HozoField'],
  },
  {
    owner: 'Field.error',
    package: '@hozo/form',
    exports: ['Field', 'HozoField'],
  },
  {
    owner: 'TextArea.root',
    package: '@hozo/form',
    exports: ['TextArea', 'HozoTextArea'],
  },
  {
    owner: 'TextArea.field',
    package: '@hozo/form',
    exports: ['TextArea', 'HozoTextArea'],
  },
  {
    owner: 'TextArea.count',
    package: '@hozo/form',
    exports: ['TextArea', 'HozoTextArea'],
  },
  {
    owner: 'NativeSelect.root',
    package: '@hozo/form',
    exports: ['NativeSelect', 'HozoNativeSelect'],
  },
  {
    owner: 'NativeSelect.indicator',
    package: '@hozo/form',
    exports: ['NativeSelect', 'HozoNativeSelect'],
  },
  {
    owner: 'NativeSelect.sheet',
    package: '@hozo/form',
    exports: ['NativeSelect', 'HozoNativeSelect'],
  },
  {
    owner: 'NativeSelect.scrim',
    package: '@hozo/form',
    exports: ['NativeSelect', 'HozoNativeSelect'],
  },
  {
    owner: 'NativeSelect.option',
    package: '@hozo/form',
    exports: ['NativeSelect', 'HozoNativeSelect'],
  },
  {
    owner: 'Calendar.root',
    package: '@hozo/form',
    exports: ['Calendar', 'HozoCalendar'],
  },
  {
    owner: 'Calendar.header',
    package: '@hozo/form',
    exports: ['Calendar', 'HozoCalendar'],
  },
  {
    owner: 'Calendar.grid',
    package: '@hozo/form',
    exports: ['Calendar', 'HozoCalendar'],
  },
  {
    owner: 'Calendar.monthButton',
    package: '@hozo/form',
    exports: ['Calendar', 'HozoCalendar'],
  },
  {
    owner: 'Calendar.day',
    package: '@hozo/form',
    exports: ['Calendar', 'HozoCalendar'],
  },
  ...datePickerPublications('DatePicker'),
  ...datePickerPublications('DateRangePicker'),
  ...datePickerPublications('DateTimePicker', { includeDone: true }),
  {
    owner: 'TimePicker.root',
    package: '@hozo/form',
    exports: ['TimePicker', 'HozoTimePicker'],
  },
  {
    owner: 'TimePicker.field',
    package: '@hozo/form',
    exports: ['TimePicker', 'HozoTimePicker'],
  },
  {
    owner: 'TimePicker.value',
    package: '@hozo/form',
    exports: ['TimePicker', 'HozoTimePicker'],
  },
  {
    owner: 'TimePicker.period',
    package: '@hozo/form',
    exports: ['TimePicker', 'HozoTimePicker'],
  },
  {
    owner: 'TimePicker.step',
    package: '@hozo/form',
    exports: ['TimePicker', 'HozoTimePicker'],
  },
  {
    owner: 'Carousel.root',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'Carousel.controls',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'Carousel.control',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'Carousel.position',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'Carousel.slide',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'Carousel.picker',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'Carousel.pickerItem',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'Carousel.currentPickerItem',
    package: '@hozo/patterns',
    exports: ['Carousel', 'HozoCarousel'],
  },
  {
    owner: 'AlertDialog.panel',
    package: '@hozo/patterns',
    exports: ['AlertDialog', 'HozoAlertDialog'],
  },
  {
    owner: 'CheckboxGroup.root',
    package: '@hozo/patterns',
    exports: ['CheckboxGroup', 'HozoCheckboxGroup'],
  },
  {
    owner: 'ToastViewport.root',
    package: '@hozo/patterns',
    exports: ['ToastViewport', 'HozoToastViewport'],
  },
  {
    owner: 'InputGroup.root',
    package: '@hozo/form',
    exports: ['InputGroup', 'HozoInputGroup'],
  },
]

// Pattern components that render their string children inside a `View`: that
// string gets the text styles at run time, a Text the caller nests does not.
// A component built on one of these forwards text the way one built on a
// `Pressable` or `View` from `@hozo/core` does (`@hozo/ui`'s Alert since #983;
// its Checkbox and Switch take their label as children the same way, #974).
//
// `sharesState` says whether the pattern's pressable shares its state with
// that Text: Checkbox's and Switch's provide `HozoInteractionContext` from
// `@hozo/behaviors`, which a `HozoText` reads; Alert has no state.
export const textHosts = [
  { package: '@hozo/patterns', export: 'Alert', sharesState: false },
  { package: '@hozo/patterns', export: 'Checkbox', sharesState: true },
  { package: '@hozo/patterns', export: 'Switch', sharesState: true },
]

// Exports the compiler lowers as one of its primitives, by package. The
// compiler trusts these packages as primitive sources (`sources.ts`) and
// maps a trusted import by name, so each export here is the Primitive of the
// same name; the manifest publishes the pairing and CI compares it with the
// compiler's table. `@hozo/ui` and `@hozo/form` are not primitive sources.
export const primitiveExports = {
  '@hozo/patterns': [
    'Avatar',
    'Chip',
    'ColorPicker',
    'Combobox',
    'CommandPalette',
    'Dialog',
    'Listbox',
    'Menu',
    'OtpInput',
    'Pagination',
    'Stepper',
  ],
}
