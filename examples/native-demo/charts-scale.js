// A third entry, for one measurement: charts at scale (#2337). Built only
// by the CI steps that time it (`scripts/android-charts-scale.sh`,
// `scripts/ios-charts-scale.sh`), with the same Android and iOS shells as
// the other two entries, so what it times is the charts and nothing else.

import { AppRegistry } from 'react-native'

import { ChartsScale } from './ChartsScale.tsx'

AppRegistry.registerComponent('HozoNativeDemo', () => ChartsScale)
