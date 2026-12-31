import { petasos } from 'petasos/e2e'

// Android on every computer: petasos would choose iOS on a Mac, and CI is Linux.
export default {
  tests: 'e2e/*.e2e.ts',
  targets: [
    {
      name: 'petasos',
      engine: petasos({ platform: 'android' }),
      app: { linkBase: 'hozo://' },
    },
  ],
}
