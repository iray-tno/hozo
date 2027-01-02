---
"@hozo/ui": minor
"@hozo/form": minor
"@hozo/patterns": patch
---

The marks on `@hozo/ui`'s own buttons are drawn with `@hozo/svg` instead of being characters: the cross of `Alert`, `Toaster`, `Chip` and `Combobox`, the arrows of `Pagination`, `Carousel`, `Calendar` and `TimePicker`, and the plus and minus of `NumberInput`. They are in the middle of their buttons in every font, and arrows turn round in a right-to-left page.

`SearchInput` has a magnifier, and a cross where it said "Clear". `PasswordInput` has an eye where it said "Show" and "Hide". `DatePicker`, `DateRangePicker` and `DateTimePicker` have a calendar on their button. Their spoken names are as they were. `icon` replaces the magnifier or the calendar, and `icon={false}` removes it.

In `@hozo/form`, `Calendar` and the three date pickers take `previousMonthIcon` and `nextMonthIcon`, `TimePicker` takes `increaseIcon` and `decreaseIcon`, and the date pickers take `icon`. Screen readers no longer read the `‹` and `▲` drawn by default.

On React Native, an icon passed to a button of `@hozo/patterns` has that button's text colour.
