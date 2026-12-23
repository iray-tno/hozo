// Platform-dispatching factory returning a `HozoNativeControls` map ready for
// `<HozoNativeControlsProvider controls={createExpoUiControls()} />`.

import type { HozoNativeControls } from '@hozo/behaviors'
import { Platform } from 'react-native'
import {
  createExpoUiAndroidControls,
  type ExpoUiAndroidControlsOptions,
} from './expo-ui-android.tsx'
import { createExpoUiIosControls, type ExpoUiIosControlsOptions } from './expo-ui-ios.tsx'

export type { ExpoUiAndroidControlsOptions } from './expo-ui-android.tsx'
export type { ExpoUiIosControlsOptions } from './expo-ui-ios.tsx'

export interface ExpoUiControlsOptions
  extends ExpoUiIosControlsOptions,
    ExpoUiAndroidControlsOptions {}

/**
 * Selects the platform-appropriate `@expo/ui@58.2.1` selective control adapter:
 * - iOS -> `@expo/ui/swift-ui`
 * - Android -> `@expo/ui/jetpack-compose`
 * - Web / other -> `null` (Web always keeps pure semantic HTML/ARIA)
 */
export function createExpoUiControls(
  options: ExpoUiControlsOptions = {},
): HozoNativeControls | null {
  if (Platform.OS === 'ios') return createExpoUiIosControls(options)
  if (Platform.OS === 'android') return createExpoUiAndroidControls(options)
  return null
}
