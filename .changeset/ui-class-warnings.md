---
'@hozo/ui': patch
---

The calendars' underline for today is now drawn on React Native too. It used to be a class kept in another module, which Native resolved at run time and could not draw, and which every build reported as unresolved. It is now written where the day is drawn, on a `View` around the number: Native draws it, and the Web keeps the same underline. `Pagination` and `Badge` combine their classes through `cx`, so no `@hozo/ui` component raises a class warning any more.
