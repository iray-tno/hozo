// An entry of its own, for one harness: a SortableList reordered with
// TalkBack on (#2729), and on iOS by the actions VoiceOver would be offered.
// Built only by `scripts/android-sortable-talkback.mjs` and
// `scripts/ios-sortable-actions.mjs`, with the same shells as the other entries. In the ordinary demo it
// would add 60 KB to a bundle whose size stands for what a typical app pays.

import { setFocusedArrowBinder } from '@hozo/behaviors/native'
import { bindFocusedArrows } from '@hozo/native'
import { AppRegistry } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import SortableScreen from './SortableScreen.tsx'

setFocusedArrowBinder(bindFocusedArrows)

AppRegistry.registerComponent('HozoNativeDemo', () => () => (
  <SafeAreaProvider>
    <SortableScreen />
  </SafeAreaProvider>
))
