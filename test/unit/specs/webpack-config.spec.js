import path from 'path'
import { createRequire } from 'module'

/**
 * Regression guard for the webpack `node` settings.
 *
 * `src/main/index.js` passes `preload: path.join(__dirname, 'preload.js')` to the
 * BrowserWindow. When webpack is allowed to inline `__dirname` (the default
 * `node.__dirname: true` in dev) the value becomes the *source*-relative dirname
 * ("src/main"), so the preload path is relative and Electron refuses to load it:
 *
 *   preload script must have absolute path
 *
 * Without the preload script the renderer never gets the `@electron/remote` shim,
 * `require('electron').remote` is undefined and the app boots to a blank window.
 * Switching the option off makes webpack leave `__dirname` alone, so node/electron
 * fills in the directory of the emitted bundle at runtime (dist/electron).
 */
// mocha loads spec files as ES modules first (this one only imports builtins, so the ESM
// path always wins), hence `createRequire` + `import.meta.dirname` instead of require/__dirname.
const require = createRequire(import.meta.url)
const electronVue = path.join(import.meta.dirname, '../../../.electron-vue')
const configs = {
  main: path.join(electronVue, 'webpack.main.config.js'),
  renderer: path.join(electronVue, 'webpack.renderer.config.js')
}

function loadConfig (file, nodeEnv) {
  const previous = process.env.NODE_ENV
  process.env.NODE_ENV = nodeEnv

  try {
    delete require.cache[require.resolve(file)]
    return require(file)
  } finally {
    delete require.cache[require.resolve(file)]
    process.env.NODE_ENV = previous
  }
}

describe('webpack configs', function () {
  // requiring the configs pulls in webpack and its plugins, which takes a few seconds
  this.timeout(60000)

  for (const mode of ['development', 'production']) {
    for (const name of Object.keys(configs)) {
      it(`leaves __dirname/__filename to the runtime in ${mode} (${name})`, () => {
        const config = loadConfig(configs[name], mode)

        expect(config.node, `${name} has no "node" section`).to.be.an('object')
        expect(config.node.__dirname).to.equal(false)
        expect(config.node.__filename).to.equal(false)
      })
    }
  }
})
