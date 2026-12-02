---
'@hozo/compiler': patch
---

A component that hands on the class props it was given, such as `className={cx(base, className)}` or `panelClassName={cx(panel, panelClassName)}`, no longer prints a warning in every build. It is reported as `CLASS_NAME_PASSED_THROUGH` at `info` severity, which `hozo dry-fit` and `hozo show` still list and builds do not print. There was nothing in that file to change: the classes are the caller's. A slot's own prop handed on through `cx` is now recognised as passed through too, where it used to be reported as an unresolved expression. Class warnings now quote the expression as written; some used to name an internal value such as `__hozoClassPlan265[0]`.
