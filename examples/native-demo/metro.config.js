// Metro configuration for the example, and the shape a real project copies.
//
// Two pieces. The transformer rewrites each `.tsx` before Babel sees it --
// the same division `@hozo/vite` uses on Web, where it runs
// `enforce: 'pre'` ahead of the React plugin. And the candidate module is
// generated at config time: a `className` the compiler can't read at build
// time is resolved on device from a project-wide map, and that map has to
// exist before the bundle starts.

const path = require('node:path')
const { getDefaultConfig } = require('@react-native/metro-config')
const { withHozo } = require('@hozo/metro/config')

const projectRoot = __dirname
const workspaceRoot = path.resolve(projectRoot, '..', '..')

const config = getDefaultConfig(projectRoot)
const dashboard = process.env.HOZO_NATIVE_DASHBOARD === '1'

// A pnpm workspace keeps dependencies outside the project directory, so
// Metro has to be told to look there. Nothing Hozo-specific -- every
// monorepo needs it.
config.watchFolders = [workspaceRoot]
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
]

// The workspace packages build against the oldest React Native they support,
// and this app runs a newer one. Left alone, the bundle would hold both, and
// two copies of React. A published package has no copy of its own, so every
// request for these goes to the one this app installs.
// `scripts/check-bundle.mjs` fails when one is missing here.
const ownedByTheApp =
  /^(?:react|react-native|react-native-safe-area-context|react-native-svg|@shopify\/react-native-skia)(?:\/|$)/
config.resolver.resolveRequest = (context, request, platform) =>
  context.resolveRequest(
    ownedByTheApp.test(request)
      ? { ...context, originModulePath: path.join(projectRoot, 'index.js') }
      : context,
    request,
    platform,
  )

// Resolve startup code from this app's React Native, too. Metro's default
// closes over the copy visible beside @react-native/metro-config; in a pnpm
// workspace with more than one React Native version that can be a different
// app's version (or no hoisted copy at all).
config.serializer.getModulesRunBeforeMainModule = () => [
  require.resolve('react-native/setup-env', { paths: [projectRoot] }),
]

// Exported as a promise, which Metro awaits. withHozo generates the
// candidate module, preserves the rest of this config, and installs its
// transformer while retaining any transformer already configured by RN,
// Expo, or another tool as the upstream handoff.
// `sources` is narrowed to `@hozo/core` here, and this example is the one
// place that should be. Hozo compiles `react-native` imports by default --
// that is how an existing Expo app gets the compiler without a rewrite --
// but `NativeBench.tsx` exists to be the hand-written React Native the
// bundle benchmark measures Hozo *against*. Compiled, it stops being a
// baseline, and the increment silently becomes Hozo-versus-Hozo.
module.exports = withHozo(config, {
  root: projectRoot,
  css: dashboard ? 'dashboard-generated/theme.css' : 'global.css',
  // Bundle probes under scripts/ name fixture files that resemble utilities.
  // `@hozo/ui` is installed for the dashboard alone. Its classes would put
  // runtime the other screens never use into the bundles measured here.
  content: dashboard
    ? { exclude: ['scripts/**'] }
    : { exclude: ['scripts/**', 'dashboard-generated/**'] },
  ...(dashboard ? {} : { sources: ['@hozo/core', '@hozo/primitives', '@hozo/patterns'] }),
})
