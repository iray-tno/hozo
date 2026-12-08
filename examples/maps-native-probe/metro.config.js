const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const projectRoot = __dirname
const workspaceRoot = path.resolve(projectRoot, '..', '..')
const config = getDefaultConfig(projectRoot)

config.watchFolders = [workspaceRoot]
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
]

// @hozo/maps has development copies of React, React Native and the binding
// in its own node_modules. Bundled beside the app's, there would be two
// Reacts and two registrations of the same native components, so every
// request for them resolves from this app.
const singletons = new Map(
  ['react', 'react/jsx-runtime', 'react-native', '@maplibre/maplibre-react-native'].map(
    (request) => [request, require.resolve(request, { paths: [projectRoot] })],
  ),
)

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const singleton = singletons.get(moduleName)
  return singleton
    ? { type: 'sourceFile', filePath: singleton }
    : context.resolveRequest(context, moduleName, platform)
}

module.exports = config
