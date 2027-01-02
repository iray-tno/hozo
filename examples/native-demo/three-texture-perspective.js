// Entry for measuring portable Three.js textured-triangle perspective fidelity
// and Skia frame cost on the Android emulator (#3245). Built only by
// `scripts/android-three-textures.sh`.

import { AppRegistry } from 'react-native'

import { ThreeTexturePerspectiveBench } from './ThreeTexturePerspectiveBench.tsx'

AppRegistry.registerComponent('HozoNativeDemo', () => ThreeTexturePerspectiveBench)
