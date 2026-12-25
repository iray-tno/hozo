const path = require('node:path')
require('./scripts/table-performance-source.cjs')()
const { withHozo } = require('@hozo/metro/config')
const { withStorybook } = require('@storybook/react-native/metro/withStorybook')
const { getDefaultConfig } = require('expo/metro-config')

const projectRoot = __dirname
const workspaceRoot = path.resolve(projectRoot, '../..')
const config = getDefaultConfig(projectRoot)
config.watchFolders = [workspaceRoot]
config.resolver.nodeModulesPaths = [
  path.join(projectRoot, 'node_modules'),
  path.join(workspaceRoot, 'node_modules'),
]

// `@hozo/maps` and `@hozo/webview` have development copies of their bindings,
// and a second copy would register the same native views twice.
// The workspace libraries must share this host's R3F hooks and Three loader
// patches, rather than resolving their separate development dependencies.
const singletons = new Map(
  [
    'react',
    'react/jsx-runtime',
    'react/jsx-dev-runtime',
    'react-native',
    'react-native-svg',
    'react-native-webview',
    '@maplibre/maplibre-react-native',
    'expo-video',
    '@react-three/fiber',
    '@react-three/fiber/native',
    'three',
  ].map((request) => [request, require.resolve(request, { paths: [projectRoot] })]),
)
// Its directory, not its entry: the entry Node finds is the Web build, whose
// native components have lost the types React Native's codegen reads.
singletons.set(
  '@shopify/react-native-skia',
  path.dirname(require.resolve('@shopify/react-native-skia/package.json')),
)
config.resolver.resolveRequest = (context, request, platform) =>
  context.resolveRequest(context, singletons.get(request) ?? request, platform)

// This dedicated app always opens Storybook. Use the Metro wrapper (not the
// production-app entry swapping wrapper) and preserve Hozo's transformer.
module.exports = withHozo(config, {
  root: projectRoot,
  css: './src/index.css',
  sources: ['@hozo/core', '@hozo/primitives', '@hozo/typography', '@hozo/patterns'],
  // The ui-docs stories render the /docs demos from apps/landing, outside
  // this root. A class a demo hands a component as a string, such as the
  // Skeleton demo's bar size, is resolved on device from the candidate map,
  // so the scan has to read those files too, or the class draws nothing
  // (#1205). The shared showcase scenes in examples/showcase hand components
  // classes the same way, such as the media seek thumb's focus outline.
  // `**/*` keeps the walk this root had without `include`.
  content: {
    include: ['**/*', '../showcase/src/**/*', '../../apps/landing/src/examples/**/*'],
  },
}).then((hozoConfig) =>
  withStorybook(hozoConfig, {
    enabled: true,
    configPath: path.join(projectRoot, '.rnstorybook'),
    docTools: false,
  }),
)
