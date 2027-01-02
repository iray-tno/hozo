import { PortalProvider } from '@hozo/behaviors'
import { ExpoRouterNavigationProvider } from '@hozo/navigation/expo-router'
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useColorScheme } from 'react-native'

import { GuestsProvider } from '../guests.tsx'

export default function RootLayout() {
  const router = useRouter()
  const dark = useColorScheme() === 'dark'
  return (
    // Expo Router's own header follows its theme; Hozo's classes follow the system.
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <ExpoRouterNavigationProvider router={router}>
        <GuestsProvider>
          {/* What floats over the page, such as a Combobox's list, is drawn here. */}
          <PortalProvider>
            <Stack>
              <Stack.Screen name="index" options={{ title: 'Guests' }} />
              <Stack.Screen name="invite" options={{ title: 'Invite' }} />
            </Stack>
          </PortalProvider>
          <StatusBar style="auto" />
        </GuestsProvider>
      </ExpoRouterNavigationProvider>
    </ThemeProvider>
  )
}
