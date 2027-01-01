import { mobile } from '@e2e-dev/mobile'
import { petasos } from 'petasos/e2e'
import { traced } from 'petasos/e2e/trace'

const scheme = process.env.LINK_BASE
export default {
  tests: 'e2e/*.e2e.ts',
  targets: [
    { name: 'petasos', engine: traced(petasos({ platform: 'ios' })), app: { linkBase: scheme } },
    {
      name: 'simulator',
      engine: traced(mobile({ platform: 'ios', device: process.env.SIM_UDID })),
      app: { linkBase: scheme, bundleId: 'com.example.hozocompare' },
    },
  ],
}
