---
'@hozo/patterns': patch
'@hozo/behaviors': patch
---

Add toasts to `@hozo/patterns`: `ToastProvider` keeps the queue, `useToast().show(message, { tone, action, duration })` adds to it, and `ToastViewport` draws it. A toast's clock stops while it is hovered or focused or the page is hidden, and resumes with the time it had left. On React Native, a toast with an action stays while a screen reader is on, and every toast lasts at least Android's accessibility timeout. Messages are announced (a live region on the Web and Android, `announceForAccessibility` on iOS); focus never moves to a toast. New translatable messages: `hozo.toast.region` and `hozo.toast.dismiss`.
