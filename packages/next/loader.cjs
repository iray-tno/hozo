// The loader as both bundlers are given it: a CommonJS door to `loader.js`.
//
// webpack's loader runner decides how to load a loader from the package's
// `"type"`, and for this package's `"module"` it calls `import()` on the
// file. In a WebContainer (StackBlitz) that `import()` fails -- "Failed to
// fetch dynamically imported module" -- although the same file loads there
// with `import()` from Node itself and with `require()`. A `.cjs` file is
// always `require`d, so webpack never reaches that path.
//
// `require()` of the ES module first, which Node supports from 20.19 and
// 22.12 and which a WebContainer's Node does; `import()` where it does not.
// The real loader calls `this.async()` itself, so it is handed a context
// whose `async` returns the callback this wrapper already took.

let imported

function load() {
  try {
    return Promise.resolve(require('./loader.js'))
  } catch (error) {
    if (error?.code !== 'ERR_REQUIRE_ESM' && error?.code !== 'ERR_REQUIRE_ASYNC_MODULE') {
      return Promise.reject(error)
    }
    imported ??= import('./loader.js')
    return imported
  }
}

module.exports = function hozoLoader(...args) {
  const callback = this.async()
  const context = Object.create(this)
  context.async = () => callback
  load()
    .then((loader) => loader.default.apply(context, args))
    .catch(callback)
}
