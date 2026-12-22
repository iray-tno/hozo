---
'@hozo/behaviors': patch
'@hozo/patterns': patch
'@hozo/ui': patch
---

Add `AlertDialog`, a question that needs an answer before anything else, such as confirming a delete. `title` and `description` are required and become its accessible name and description. On the Web its role is `alertdialog` and focus starts on the safe button. Escape and Android's Back decline, and a press on the scrim does nothing. When `onConfirm` returns a promise, both buttons are disabled until it settles. The safe button's default word is the `hozo.alertDialog.cancel` message.
