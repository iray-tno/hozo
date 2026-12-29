// Fixed accessibility review mapping for `hozo a11y-report` (RFC 025 §3).
//
// Each entry pairs a compiler diagnostic code with fixed review questions and
// fixed W3C WCAG 2.2 / WCAG2ICT links. These are prompts for human review,
// never conformance verdicts or rule-to-violation lookups.

export const MAPPING_VERSION = 1

export const WCAG_22_URL = 'https://www.w3.org/TR/WCAG22/'
export const WCAG2ICT_22_URL = 'https://www.w3.org/TR/wcag2ict-22/'

const WCAG = {
  '1.1.1': {
    criterion: '1.1.1',
    title: 'Non-text Content',
    url: 'https://www.w3.org/TR/WCAG22/#non-text-content',
  },
  '1.3.1': {
    criterion: '1.3.1',
    title: 'Info and Relationships',
    url: 'https://www.w3.org/TR/WCAG22/#info-and-relationships',
  },
  '1.4.3': {
    criterion: '1.4.3',
    title: 'Contrast (Minimum)',
    url: 'https://www.w3.org/TR/WCAG22/#contrast-minimum',
  },
  '2.1.1': {
    criterion: '2.1.1',
    title: 'Keyboard',
    url: 'https://www.w3.org/TR/WCAG22/#keyboard',
  },
  '2.1.2': {
    criterion: '2.1.2',
    title: 'No Keyboard Trap',
    url: 'https://www.w3.org/TR/WCAG22/#no-keyboard-trap',
  },
  '2.3.3': {
    criterion: '2.3.3',
    title: 'Animation from Interactions',
    url: 'https://www.w3.org/TR/WCAG22/#animation-from-interactions',
  },
  '2.4.3': {
    criterion: '2.4.3',
    title: 'Focus Order',
    url: 'https://www.w3.org/TR/WCAG22/#focus-order',
  },
  '2.5.3': {
    criterion: '2.5.3',
    title: 'Label in Name',
    url: 'https://www.w3.org/TR/WCAG22/#label-in-name',
  },
  '4.1.2': {
    criterion: '4.1.2',
    title: 'Name, Role, Value',
    url: 'https://www.w3.org/TR/WCAG22/#name-role-value',
  },
}

const refs = (...ids) => ids.map((id) => WCAG[id])

/**
 * The 17 A11Y_* and ARIA_* diagnostic codes covered by RFC 025 §3.
 * Kept aligned with `scripts/a11y-corpus.mjs` (`/^(A11Y_|ARIA_)/`).
 */
export const CORPUS_A11Y_MAP = Object.freeze({
  A11Y_DIALOG_WITHOUT_DISMISS: {
    group: 'corpus-a11y',
    wcagReferences: refs('2.1.2'),
    prompt: '2.1.2: can keyboard focus leave the dialog through an available action?',
  },
  A11Y_DUPLICATE_ID: {
    group: 'corpus-a11y',
    wcagReferences: refs('1.3.1', '4.1.2'),
    prompt:
      '1.3.1, 4.1.2: does a label or relationship point to the wrong element or disappear? Check rendered instances. Never claim a 4.1.1 failure; parsing was removed in WCAG 2.2.',
  },
  A11Y_UNRESOLVED_ID: {
    group: 'corpus-a11y',
    wcagReferences: refs('1.3.1', '4.1.2'),
    prompt:
      '1.3.1, 4.1.2: does a label or relationship point to the wrong element or disappear? Check rendered instances. Never claim a 4.1.1 failure; parsing was removed in WCAG 2.2.',
  },
  A11Y_HEADING_LEVEL_SKIPPED: {
    group: 'corpus-a11y',
    wcagReferences: refs('1.3.1'),
    prompt:
      '1.3.1: does the heading structure express the actual hierarchy? A jump alone is inconclusive.',
  },
  A11Y_HIDDEN_BUT_FOCUSABLE: {
    group: 'corpus-a11y',
    wcagReferences: refs('2.4.3', '4.1.2'),
    prompt: '2.4.3, 4.1.2: which controls receive focus and which can be identified?',
  },
  A11Y_INTERACTIVE_NESTING: {
    group: 'corpus-a11y',
    wcagReferences: refs('2.4.3', '4.1.2'),
    prompt: '2.4.3, 4.1.2: which controls receive focus and which can be identified?',
  },
  A11Y_INTERACTIVE_WITHOUT_ROLE: {
    group: 'corpus-a11y',
    wcagReferences: refs('4.1.2', '1.1.1'),
    prompt:
      '4.1.2: which name and role reach the control? For an image also check 1.1.1 and whether it is decorative.',
  },
  A11Y_MISSING_ACCESSIBLE_NAME: {
    group: 'corpus-a11y',
    wcagReferences: refs('4.1.2', '1.1.1'),
    prompt:
      '4.1.2: which name and role reach the control? For an image also check 1.1.1 and whether it is decorative.',
  },
  A11Y_NAME_NOT_FORWARDED: {
    group: 'corpus-a11y',
    wcagReferences: refs('4.1.2', '1.1.1'),
    prompt:
      '4.1.2: which name and role reach the control? For an image also check 1.1.1 and whether it is decorative.',
  },
  A11Y_LABEL_NOT_IN_NAME: {
    group: 'corpus-a11y',
    wcagReferences: refs('2.5.3'),
    prompt: '2.5.3: is the visible label included in the accessible name?',
  },
  A11Y_POSITIVE_TAB_INDEX: {
    group: 'corpus-a11y',
    wcagReferences: refs('2.4.3'),
    prompt: '2.4.3: does the resulting order preserve meaning and operability?',
  },
  A11Y_PRESS_WITHOUT_KEYBOARD: {
    group: 'corpus-a11y',
    wcagReferences: refs('2.1.1'),
    prompt: '2.1.1: can the action be completed by keyboard? Check that the handler is an action.',
  },
  ARIA_INCOMPLETE_PATTERN: {
    group: 'corpus-a11y',
    wcagReferences: refs('1.3.1', '4.1.2'),
    prompt: '1.3.1, 4.1.2: are required relationships, roles and states present after composition?',
  },
  ARIA_INVALID_VALUE: {
    group: 'corpus-a11y',
    wcagReferences: refs('4.1.2'),
    prompt: '4.1.2: is a required name, state or value missing or wrong in the resulting tree?',
  },
  ARIA_NAME_PROHIBITED: {
    group: 'corpus-a11y',
    wcagReferences: refs('4.1.2'),
    prompt: '4.1.2: is a required name, state or value missing or wrong in the resulting tree?',
  },
  ARIA_PROP_NOT_ALLOWED: {
    group: 'corpus-a11y',
    wcagReferences: refs('4.1.2'),
    prompt: '4.1.2: is a required name, state or value missing or wrong in the resulting tree?',
  },
  ARIA_UNKNOWN_ATTRIBUTE: {
    group: 'corpus-a11y',
    wcagReferences: refs('4.1.2'),
    prompt: '4.1.2: is a required name, state or value missing or wrong in the resulting tree?',
  },
})

/**
 * Additional accessibility-relevant signals reported separately from the
 * corpus A11Y/ARIA subtotal so corpus numbers remain comparable (RFC 025 §3).
 */
export const ADDITIONAL_SIGNAL_MAP = Object.freeze({
  LOW_CONTRAST_TEXT_ON_SURFACE: {
    group: 'additional-signal',
    wcagReferences: refs('1.4.3'),
    prompt: '1.4.3: verify rendered colours, text size and exceptions.',
  },
  MOTION_IGNORES_REDUCED_MOTION: {
    group: 'additional-signal',
    wcagReferences: refs('2.3.3'),
    prompt:
      '2.3.3 (AAA, interaction-triggered motion only): check necessity and whether motion can be disabled.',
  },
  ROLE_HAS_NO_WEB_EQUIVALENT: {
    group: 'additional-signal',
    wcagReferences: [],
    prompt:
      'Host inspection: verify how the rendered Web and Native accessibility trees expose this role (no automatic WCAG criterion assigned).',
  },
  FOCUSABLE_DISABLED_UNSUPPORTED: {
    group: 'additional-signal',
    wcagReferences: [],
    prompt:
      'Host inspection: verify how focus and assistive technology treat this disabled control on each target (no automatic WCAG criterion assigned).',
  },
  INVALID_SEMANTIC_NESTING: {
    group: 'additional-signal',
    wcagReferences: [],
    prompt:
      'Host inspection: verify whether nested semantic elements break rendered host trees or announcements (no automatic WCAG criterion assigned).',
  },
})

export const UNMAPPED_A11Y_PROMPT =
  'Unmapped accessibility diagnostic code; inspect the source and rendered accessibility tree manually.'

/**
 * Classify a compiler diagnostic code for RFC 025 reporting.
 * Returns `null` for non-accessibility diagnostics that stay in the original audit.
 */
export function classifyDiagnostic(code) {
  if (Object.hasOwn(CORPUS_A11Y_MAP, code)) {
    return { ...CORPUS_A11Y_MAP[code], mapped: true }
  }
  if (Object.hasOwn(ADDITIONAL_SIGNAL_MAP, code)) {
    return { ...ADDITIONAL_SIGNAL_MAP[code], mapped: true }
  }
  if (/^(A11Y_|ARIA_)/.test(code)) {
    return {
      group: 'corpus-a11y',
      wcagReferences: [],
      prompt: UNMAPPED_A11Y_PROMPT,
      mapped: false,
    }
  }
  return null
}

/** Manual review evidence fields requested for every human task (RFC 025 §4). */
export const MANUAL_REVIEW_EVIDENCE_FIELDS = Object.freeze([
  'buildIdentifier',
  'os',
  'browserOrAppVersion',
  'inputMethod',
  'assistiveTechnologyAndVersion',
  'steps',
  'expectedResult',
  'actualResult',
  'evidenceLink',
])

/** Fixed human review prompts (RFC 025 §4). Never an exhaustive test plan. */
export const MANUAL_REVIEW_PROMPTS = Object.freeze([
  {
    id: 'web-screen-reader-keyboard',
    target: 'Web, NVDA or VoiceOver',
    task: 'Navigate by heading, then complete a real task (including an error and recovery) with the keyboard.',
    expectedObservation: 'Order, names, focus visibility, traps and focus after dismissal.',
    matchObservation: (obs) => obs.backend === 'web' || obs.backend === 'source',
  },
  {
    id: 'android-talkback',
    target: 'Android, TalkBack',
    task: 'Swipe and explore by touch; activate, go back and retry a real task (including an error and recovery).',
    expectedObservation: 'Reachable controls, announcements, changed values and return focus.',
    matchObservation: (obs) => obs.backend === 'native' || obs.backend === 'source',
  },
  {
    id: 'ios-voiceover',
    target: 'iOS, VoiceOver',
    task: 'Use the rotor, swipe, activate and dismiss through a real task (including an error and recovery).',
    expectedObservation: 'Missing stops, state changes, errors and restored focus.',
    matchObservation: (obs) => obs.backend === 'native' || obs.backend === 'source',
  },
  {
    id: 'preferences-all-targets',
    target: 'Each supported target',
    task: 'Enlarge text, change contrast and motion preferences, and repeat the task.',
    expectedObservation: 'Clipping, reliance on colour, obscured controls and motion.',
    matchObservation: (obs) =>
      obs.code === 'LOW_CONTRAST_TEXT_ON_SURFACE' || obs.code === 'MOTION_IGNORES_REDUCED_MOTION',
  },
])
