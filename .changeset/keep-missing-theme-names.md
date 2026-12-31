---
'@hozo/compiler': patch
---

On the Web, a class such as `rounded-card` or `animate-wiggle` that the theme does not define now stays on the element when it is written in an expression: `cx('p-4', active && 'rounded-card')`. It was removed without a warning, so the project's own CSS for it did not apply. `className="rounded-card"` already kept it. The same goes for a component's second class list, such as `removeClassName`.
