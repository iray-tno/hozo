# @hozo/nitro-ui

## 0.10.1

### Patch Changes

- [#2835](https://github.com/iray-tno/hozo/pull/2835) [`f0bcd09`](https://github.com/iray-tno/hozo/commit/f0bcd09f5c56b3be8d0cb5ae3fd221ac5e87d5be) Thanks [@iray-tno](https://github.com/iray-tno)! - The experimental NitroUI target now follows `nitro-ui-renderer@0.7.0`. That release removed `scaleZ`, so `scale-z-*` is reported with a diagnostic instead of emitted. The bundler plugin's context type also accepts the `target` that 0.7.0 passes.
- Updated dependencies [[`f0bcd09`](https://github.com/iray-tno/hozo/commit/f0bcd09f5c56b3be8d0cb5ae3fd221ac5e87d5be)]:
  - @hozo/compiler@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`eeeb8bc`](https://github.com/iray-tno/hozo/commit/eeeb8bcd85122991f70a34f0ae728336155f7467), [`61abbfe`](https://github.com/iray-tno/hozo/commit/61abbfe509496dc2466ea6b26cac86c7da96ce1e), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/compiler@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [[`812a88e`](https://github.com/iray-tno/hozo/commit/812a88eaae4db79f8a0e1356eb765593f14847be), [`21c9c46`](https://github.com/iray-tno/hozo/commit/21c9c46b0b1d5aae95d6a7f2c557247b546429ad), [`49d8611`](https://github.com/iray-tno/hozo/commit/49d8611af0b9feaea55e57e1fa69441a90c69789), [`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`48d526e`](https://github.com/iray-tno/hozo/commit/48d526e5830f2172495bd5acb33a2ac25f1a159c), [`b433506`](https://github.com/iray-tno/hozo/commit/b433506495f2e8899395f45bbd94b5b277f6f6ef), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/compiler@0.9.0

## 0.8.0

### Minor Changes

- [#2613](https://github.com/iray-tno/hozo/pull/2613) [`b35ee1d`](https://github.com/iray-tno/hozo/commit/b35ee1d9e8b9d4db036c094f287ceb8f28d57346) Thanks [@iray-tno](https://github.com/iray-tno)! - New, experimental: `@hozo/nitro-ui`, a Rolldown plugin that compiles Hozo components for NitroUI (`nitro-ui-renderer` 0.4.0). It emits no accessibility props, because 0.4.0 has none, and warns on every element that loses some; `accessibility: 'proposed'` emits the API proposed upstream instead. `compileNitroUi` takes the same option, and its default is now `'off'`.

### Patch Changes

- [#2615](https://github.com/iray-tno/hozo/pull/2615) [`3e092ed`](https://github.com/iray-tno/hozo/commit/3e092ed036286520191d6320703236ea79c9ea18) Thanks [@iray-tno](https://github.com/iray-tno)! - NitroUI: a `ScrollView`'s children go into one `ScrollViewContent`, which Android requires, and an `Image` crops to its own box, as on React Native and the Web. Found by running a screen on an Android emulator.
- Updated dependencies [[`517382a`](https://github.com/iray-tno/hozo/commit/517382af57f4ee504753acc0f2903f04043372b5), [`af46bf8`](https://github.com/iray-tno/hozo/commit/af46bf8302dbbba01232d5fc9f6a575f07d18e81), [`5a6db88`](https://github.com/iray-tno/hozo/commit/5a6db88d7879e12538bb363850123a7a8f441020), [`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d), [`58469d7`](https://github.com/iray-tno/hozo/commit/58469d7bc24a15c4f2282c559c4952fb4b16c957), [`4cb832d`](https://github.com/iray-tno/hozo/commit/4cb832d9e6e23504df32c69746d744e46b8babaf), [`3e092ed`](https://github.com/iray-tno/hozo/commit/3e092ed036286520191d6320703236ea79c9ea18), [`b35ee1d`](https://github.com/iray-tno/hozo/commit/b35ee1d9e8b9d4db036c094f287ceb8f28d57346), [`8ed3242`](https://github.com/iray-tno/hozo/commit/8ed3242f91a6e36e9eaee521dbf0a25cd838b78f), [`fb8879c`](https://github.com/iray-tno/hozo/commit/fb8879c39c32ff5471e6f7e3a8c926b7705a373a), [`a8cb00a`](https://github.com/iray-tno/hozo/commit/a8cb00a84315613a541f826b18762e6ae3b94907), [`96c20b2`](https://github.com/iray-tno/hozo/commit/96c20b230eed50753abd3546acacf57b5913d03b), [`30f1b48`](https://github.com/iray-tno/hozo/commit/30f1b4815a86fd4c56782b3e9fa3f0caa30fb249), [`3c73f23`](https://github.com/iray-tno/hozo/commit/3c73f23ed9911530d4b405f9e05579588212d897)]:
  - @hozo/compiler@0.8.0
