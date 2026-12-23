---
'@hozo/compiler': patch
---

Web and Native now check JSX returned by `&&`, ternaries and concise `.map()` callbacks for accessibility issues such as missing ARIA states and positive tab order. Separate branches keep independent ID and heading checks.
