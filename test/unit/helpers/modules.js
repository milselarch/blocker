'use strict'

/**
 * Helpers for isolating modules from the electron runtime.
 *
 * Several renderer modules `require()` things that only exist inside electron
 * (`electron`, `@electron/remote`) or that shell out to the operating system
 * (`./tasky` -> `ps`/`tasklist`). The unit tests stub those by seeding node's
 * module cache before the module under test is loaded, then drop the cache
 * again so the next test starts from a clean slate.
 */

const Module = require('module')

function resolve (request, from) {
  return Module._resolveFilename(request, from || module.parent)
}

function seed (request, exports, from) {
  const filename = resolve(request, from)
  require.cache[filename] = {
    id: filename,
    filename,
    loaded: true,
    exports
  }
  return filename
}

function unseed (request, from) {
  let filename
  try {
    filename = resolve(request, from)
  } catch (err) {
    return
  }
  delete require.cache[filename]
}

function forget (request) {
  const filename = resolve(request)
  delete require.cache[filename]
  return filename
}

/**
 * Load `request` with `stubs` seeded (and everything under `dependencies`
 * dropped from the cache first). The stubs are removed again afterwards, so
 * callers get a module instance that is never reused by later tests.
 */
function loadWithStubs (request, stubs, dependencies) {
  (dependencies || []).forEach(forget)

  const seeded = Object.keys(stubs).map(key => {
    const from = stubs[key] && stubs[key].$from
    const exports = stubs[key] && stubs[key].$from ? stubs[key].exports : stubs[key]
    return seed(key, exports, from)
  })

  try {
    const filename = forget(request)
    return require(filename)
  } finally {
    seeded.forEach(filename => { delete require.cache[filename] })
  }
}

module.exports = { seed, unseed, forget, loadWithStubs, resolve }

/**
 * Like loadWithStubs() but intercepts `Module._load`, so builtin modules (`os`,
 * `child_process`) and relative requests (`./tasky`) can be replaced too.
 */
function loadWithMocks (request, mocks, dependencies) {
  (dependencies || []).forEach(forget)

  const original = Module._load
  Module._load = function (id, parent, isMain) {
    if (Object.prototype.hasOwnProperty.call(mocks, id)) {
      const mock = mocks[id]
      // `{ $throws: error }` makes the require itself blow up, like a missing
      // or broken optional dependency
      if (mock && mock.$throws) { throw mock.$throws }
      return mock
    }
    return original.call(this, id, parent, isMain)
  }

  try {
    return require(forget(request))
  } finally {
    Module._load = original
  }
}

module.exports.loadWithMocks = loadWithMocks
