// Generated from packages/ui/spec.json by scripts/a2ui-spec-enums.mjs.
// Do not edit by hand; run `node scripts/a2ui-spec-enums.mjs` to update.

export const HOZO_UI_SPEC_ENUMS = {
  Stack: {
    direction: ['column', 'row'],
    gap: ['loose', 'none', 'normal', 'tight'],
    align: ['center', 'end', 'start', 'stretch'],
  },
  Alert: {
    tone: ['accent', 'danger', 'neutral'],
    live: ['assertive', 'off', 'polite'],
  },
  Badge: {
    tone: ['accent', 'danger', 'neutral'],
  },
  Tabs: {
    orientation: ['both', 'horizontal', 'vertical'],
  },
  Slider: {
    orientation: ['horizontal', 'vertical'],
  },
  Button: {
    tone: ['accent', 'danger', 'neutral', 'quiet'],
    size: ['md', 'sm'],
  },
  Spinner: {
    size: ['lg', 'md', 'sm'],
  },
} as const
