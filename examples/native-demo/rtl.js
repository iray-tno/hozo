import { AppRegistry } from 'react-native'

import { RtlLayoutProbe } from './RtlLayoutProbe.tsx'

// A separate Metro entry so the ordinary demo's bundle budget stays a
// measurement of that app, not of the on-device regression fixtures.
AppRegistry.registerComponent('HozoNativeDemo', () => RtlLayoutProbe)
