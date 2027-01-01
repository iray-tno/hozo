import { ExpoRouterNavigationProvider } from '@hozo/navigation/expo-router'
import { Stack, useRouter } from 'expo-router'

export default function RootLayout() {
  const router = useRouter()
  return (
    <ExpoRouterNavigationProvider router={router}>
      {/* On iOS, Expo Router lets a screen start behind its header unless told
          not to, and a button there cannot be pressed. */}
      <Stack screenOptions={{ headerTransparent: false }} />
    </ExpoRouterNavigationProvider>
  )
}
