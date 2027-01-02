# @hozo/storybook

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @hozo/vite@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [[`c2f3cbe`](https://github.com/iray-tno/hozo/commit/c2f3cbec3f986dffd4a0bbe421dfbd17b6253a2b)]:
  - @hozo/vite@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [[`05b8e7a`](https://github.com/iray-tno/hozo/commit/05b8e7a77317a590daa1da658ac5793c5e3621ba)]:
  - @hozo/vite@0.12.0

## 0.11.0

### Patch Changes

- Updated dependencies [[`3f7dfba`](https://github.com/iray-tno/hozo/commit/3f7dfba172929706bb5b910518de0382fc033b8c), [`cc161bd`](https://github.com/iray-tno/hozo/commit/cc161bdaf30ec746ad71c44a10c5cdbfe2de8912)]:
  - @hozo/vite@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/vite@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies []:
  - @hozo/vite@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [[`a300be8`](https://github.com/iray-tno/hozo/commit/a300be88c4b6bfe149bbb81ada01654a91028d2a)]:
  - @hozo/vite@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [[`4114e90`](https://github.com/iray-tno/hozo/commit/4114e9075d3a501387466609f93e7d04f0918b28)]:
  - @hozo/vite@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [[`30fa742`](https://github.com/iray-tno/hozo/commit/30fa742566bcdd7ceac08962fd27d75cd656db24), [`c55e349`](https://github.com/iray-tno/hozo/commit/c55e34925465a8c5bdeaeb515e44eb0f2ce4d7e1), [`f5932ee`](https://github.com/iray-tno/hozo/commit/f5932ee4eab47ab1b45b6cd86c52ac4f4ae1130b), [`03323ee`](https://github.com/iray-tno/hozo/commit/03323ee7a25701e2c5d0b0005bec4f4c0e3e9079)]:
  - @hozo/vite@0.7.0

## 0.6.0

### Patch Changes

- Updated dependencies []:
  - @hozo/vite@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`adb71ba`](https://github.com/iray-tno/hozo/commit/adb71bac91db873c97c14ce687244f3d8b29c1c2), [`39ca6b8`](https://github.com/iray-tno/hozo/commit/39ca6b8375fc4353ea06a5f1ef4412ba216580d6)]:
  - @hozo/vite@0.5.1

## 0.5.0

### Patch Changes

- [#2039](https://github.com/iray-tno/hozo/pull/2039) [`f275261`](https://github.com/iray-tno/hozo/commit/f2752612d8b73d422b15feff4ce921689a68f997) Thanks [@iray-tno](https://github.com/iray-tno)! - `@hozo/storybook` no longer adds a second `hozo()` when Storybook's Vite config already has one. Storybook's Vite builder loads the project's `vite.config`, so a Vite project that followed both getting-started guides ran Hozo twice in Storybook, which can drop CSS (a Vite build of `examples/login-demo` with two lost the scroll-view and pointer-events base rules). The project's own `hozo()` and its options now stand.
- Updated dependencies [[`2f386b3`](https://github.com/iray-tno/hozo/commit/2f386b331c1138559f6853f5914d6e17d0906a41), [`761c10e`](https://github.com/iray-tno/hozo/commit/761c10eff8b5a557fa515caa0013a9a3e15c57d2), [`43575f1`](https://github.com/iray-tno/hozo/commit/43575f1ba514c3b6e9ee802c98ed258e7b39c8f0), [`13f3627`](https://github.com/iray-tno/hozo/commit/13f36270cf3c0b74d1deded097f934f1cab8dc7e), [`cb279ae`](https://github.com/iray-tno/hozo/commit/cb279aea998bd95c38992ccfc24abf19fd4ae238), [`8848082`](https://github.com/iray-tno/hozo/commit/88480828311188e4d014ad6db4dc21474071dbdb), [`b13d353`](https://github.com/iray-tno/hozo/commit/b13d353104667860f4a9b6c93a2bb0113c83765e), [`77966e2`](https://github.com/iray-tno/hozo/commit/77966e2cd550358692060dfa9093247582ed0933), [`305ce63`](https://github.com/iray-tno/hozo/commit/305ce6317b385fa7e8c8199cd19ca699032cf2b3), [`b3cf38b`](https://github.com/iray-tno/hozo/commit/b3cf38b30f2fe748c4f73110d01de2566826355a)]:
  - @hozo/vite@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies []:
  - @hozo/vite@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [[`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6)]:
  - @hozo/vite@0.3.0

## 0.2.0

- Correct the Vite peer range to `^8.0.0` in line with the Vite integration.
- Release with the compiler’s source-package discovery and motion/theme support. React Native Storybook lives in the repository showcase application; this package remains the Web Storybook integration.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/vite@0.2.0
