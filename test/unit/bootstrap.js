'use strict'

/**
 * Mocha bootstrap for the unit tests.
 *
 * The renderer sources are written as ES modules with `@/...` imports, so we
 * compile them on the fly with @babel/register (BABEL_ENV=test) and teach
 * node's resolver about the `@` alias used by webpack.
 */
const path = require('path')
const Module = require('module')

process.env.BABEL_ENV = 'test'

require('@babel/register')({
  extensions: ['.js', '.ts'],
  ignore: [/node_modules/]
})

const rendererRoot = path.resolve(__dirname, '../../src/renderer')
const resolveFilename = Module._resolveFilename

Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith('@/')) {
    request = path.join(rendererRoot, request.slice(2))
  }

  return resolveFilename.call(this, request, ...rest)
}

const chai = require('chai')
global.expect = chai.expect
global.should = chai.should()
global.assert = chai.assert

/**
 * The renderer requires `electron` and `@electron/remote` directly (the app
 * runs with node integration), which do not exist inside plain node. Seed the
 * small surface the modules under test touch so importing them works; specs
 * that need different behaviour seed their own version first
 * (see test/unit/helpers/modules.js).
 */
function seedModule (request, exports) {
  const filename = Module._resolveFilename(request, module)
  require.cache[filename] = {
    id: filename,
    filename,
    loaded: true,
    exports
  }
}

const fakeWebContents = {
  getOSProcessId: () => 1000,
  getURL: () => 'file:///test',
  send () {},
  executeJavaScript: () => Promise.resolve()
}

seedModule('@electron/remote', {
  process: { pid: 1001 },
  getCurrentWebContents: () => fakeWebContents,
  getCurrentWindow: () => ({
    setMenuBarVisibility () {},
    setAlwaysOnTop () {},
    setFullScreen () {},
    minimize () {},
    focus () {},
    webContents: fakeWebContents
  }),
  screen: { getAllDisplays: () => [{ id: 1, bounds: {} }] },
  enable () {},
  initialize () {}
})

seedModule('electron', {
  app: {
    on () {},
    whenReady: () => Promise.resolve(),
    getPath: () => '/tmp/blocker-unit-test',
    quit () {}
  },
  BrowserWindow: function BrowserWindow () {},
  session: { defaultSession: { setPermissionRequestHandler () {} } },
  ipcMain: { on () {} },
  remote: undefined
})
