# Security policy

## Reporting a vulnerability

Please do not open a public issue or pull request for a security
problem: it tells everybody before there is a fix.

Report it privately instead, with
[**Report a vulnerability**](https://github.com/iray-tno/hozo/security/advisories/new)
on this repository's Security tab. Only you and the maintainer can read it.

It helps to include:

- the package or crate, and its version
- where it runs: the build (Vite, Next.js, Metro), a browser, or iOS and Android
- the smallest source or steps that show the problem
- what somebody could do with it

A report without all of these is still welcome.

## What to expect

A first reply within a week. After that the conversation stays in the private
report until a fix is released, and the published advisory credits you unless
you ask it not to.

## Which versions get fixes

Only the latest release. Hozo is `0.x`, and a fix ships as a new version rather
than being carried back to earlier ones.

This covers every `@hozo/*` package on npm and every `hozo_*` crate on
crates.io. They are released together, at one version.

A vulnerability in a dependency belongs with that dependency. Report it here
too if Hozo makes it reachable, or if Hozo has to change to take the fix.
