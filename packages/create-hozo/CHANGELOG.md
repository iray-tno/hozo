# create-hozo

## 0.14.0

## 0.13.0

### Patch Changes

- [#3311](https://github.com/iray-tno/hozo/pull/3311) [`ee85141`](https://github.com/iray-tno/hozo/commit/ee851410e48286f49acebafbeb3a07ffb21b298e) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, `Combobox`'s list floats over the page instead of moving what follows it down, in an app wrapped in `PortalProvider`. It goes above the field when the keyboard leaves more room there, and follows the field as the page scrolls. Without a provider, and while a screen reader is on, it stays under the field as before. `Dialog`, `BottomSheet` and `Drawer` now hold a provider of their own; your own `Modal`, or a screen presented as a modal, needs one inside it. On the Web `PortalProvider`'s `container` is now optional, so one root can be written for both, and the Expo template has the provider in place.

## 0.12.0

### Minor Changes

- [#3094](https://github.com/iray-tno/hozo/pull/3094) [`6e66032`](https://github.com/iray-tno/hozo/commit/6e660320786cb19d3989baddb9d429c683b87a82) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the `create-hozo` scaffolder package (`npm create hozo@latest`) bundling Hozo's seven tested templates (`vite`, `expo`, `next`, `astro`, `tanstack-start`, `dashboard`, `a2ui`) with interactive TTY prompts, non-interactive flags (`--template`, `--pm`, `--no-install`, `--force`, `--yes`, `--format json`), and safe non-empty directory handling.

Changelog entries are managed by Changesets.
