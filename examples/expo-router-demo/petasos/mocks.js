// JavaScript in place of native modules petasos does not have.

// iOS's Increase Contrast, off as on a new phone. `@hozo/engine` reads it when
// the app starts, and petasos 0.0.9 answers the other accessibility settings
// but not this one. Delete this once petasos does.
const accessibility = __petasos.modules.AccessibilityManager
if (accessibility && !accessibility.getCurrentDarkerSystemColorsState) {
  accessibility.getCurrentDarkerSystemColorsState = (onSuccess) => onSuccess(false)
}
