import { PortalProvider } from '@hozo/behaviors'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import Storybook from './.rnstorybook'

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Where a toast is drawn: over the app, not inside its story. */}
        <PortalProvider>
          <Storybook />
        </PortalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
