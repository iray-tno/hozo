import { petasos } from 'petasos/e2e'

// Each target names its platform: petasos would choose by computer, and a
// script has to mean the same on a Mac and in CI. iOS runs on Linux too, but
// Apple's fonts only come with macOS, so its text is only the right size there.
const app = { linkBase: 'hozo://' }

export default {
  tests: 'e2e/*.e2e.ts',
  targets: [
    { name: 'petasos', engine: petasos({ platform: 'android' }), app },
    { name: 'petasos-ios', engine: petasos({ platform: 'ios' }), app },
  ],
}
