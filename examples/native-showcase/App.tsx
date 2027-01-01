import { PortalProvider } from '@hozo/behaviors/native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import Storybook from './.rnstorybook'

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Where a toast and a floating list are drawn: over the app, not inside a story. */}
        <PortalProvider>
          <Storybook />
        </PortalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
