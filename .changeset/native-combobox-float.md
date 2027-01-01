---
'@hozo/patterns': minor
'@hozo/behaviors': minor
'@hozo/ui': minor
'create-hozo': patch
---

On React Native, `Combobox`'s list floats over the page instead of moving what follows it down, in an app wrapped in `PortalProvider`. It goes above the field when the keyboard leaves more room there, and follows the field as the page scrolls. Without a provider, and while a screen reader is on, it stays under the field as before. `Dialog`, `BottomSheet` and `Drawer` now hold a provider of their own; your own `Modal`, or a screen presented as a modal, needs one inside it. On the Web `PortalProvider`'s `container` is now optional, so one root can be written for both, and the Expo template has the provider in place.
