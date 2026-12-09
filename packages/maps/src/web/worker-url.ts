/**
 * Where MapLibre's worker script is served from, when a bundler plugin knows.
 *
 * MapLibre finds its worker as a file beside its own module, by a URL it
 * builds at run time. A bundler cannot see that reference, so a bundled app
 * moves `maplibre-gl` into a hashed chunk and leaves the worker behind: the
 * worker request 404s and the map draws its background and nothing else
 * (#2656).
 *
 * `@hozo/vite` and `@hozo/next` replace this module with one that imports the
 * worker file as an asset, which makes the bundler emit it and hand back its
 * URL. Without either plugin this stays undefined and MapLibre keeps its own
 * lookup, which works wherever its `dist` folder is served as it is.
 */
export const workerUrl: string | undefined = undefined
