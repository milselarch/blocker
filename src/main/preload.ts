/**
 * Legacy renderer compatibility shim.
 *
 * The renderer was written back when `require('electron').remote` was still a
 * thing. The remote module was removed in Electron 14 (and is a security
 * hazard), but parts of the renderer still expect it to exist. `@electron/remote`
 * is initialised (and enabled per window) in the main process, this preload
 * simply exposes it under the old property again.
 *
 * Preload scripts and node integrated renderers share the same module
 * instance, so `require('electron').remote` resolves for the page as well.
 */
import path from 'path'
import electron from 'electron'

interface RemoteLike {
  getCurrentWindow: () => unknown
  [key: string]: unknown
}

const remoteElectron = electron as typeof electron & { remote?: RemoteLike }

if (!remoteElectron.remote) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    remoteElectron.remote = require('@electron/remote')
  } catch (err) {
    console.error('[preload] unable to expose @electron/remote:', err)
  }
}

/**
 * In development the renderer bundle is served from the dev server, so node can
 * not infer where the project's `node_modules` live and every external
 * `require()` would fail. The dev runner passes the location through
 * `BLOCKER_DEV_NODE_MODULES`; only then do we teach the page's `require()`
 * about it. Packaged builds keep their plain node resolution.
 */
const devNodeModules = process.env.BLOCKER_DEV_NODE_MODULES
const globalWithRequire = global as any

if (devNodeModules && typeof globalWithRequire.require === 'function') {
  const pageRequire = globalWithRequire.require

  globalWithRequire.require = function (request: string): unknown {
    try {
      return pageRequire(request)
    } catch (err) {
      if (request.startsWith('.') || path.isAbsolute(request)) throw err
      return pageRequire(path.join(devNodeModules, request))
    }
  }
}
