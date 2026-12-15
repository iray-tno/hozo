---
'@hozo/primitives': minor
'@hozo/semantics': minor
'@hozo/engine': minor
'@hozo/compiler': minor
---

`View` and the semantic containers take `inert`, for a subtree that stays on the page but must not be reached: a closed drawer, an off-screen slide, a copy drawn only to be measured. On the Web it is the `inert` attribute. React Native has none, so the compiler writes `pointerEvents="none"` and the props that hide the subtree from TalkBack and VoiceOver; a hardware keyboard can still focus a control inside. A box that is both `aria-hidden` and `inert` no longer gets the `A11Y_HIDDEN_BUT_FOCUSABLE` warning.
