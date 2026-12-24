---
'@hozo/compiler': patch
---

Native compilation warns when an accessible `TouchableOpacity` or `TouchableWithoutFeedback` has an `onPress` action without a role. Shared roles such as `button` now reach these React Native components through `accessibilityRole`. The check respects explicit `accessible={false}` and a role on the direct child cloned by `TouchableWithoutFeedback`.
