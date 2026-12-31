'use strict'

/**
 * Babel configuration shared by the main / renderer bundles and by the mocha
 * based unit tests.
 *
 * `BABEL_ENV` is set by the webpack configs (`.electron-vue/*.js`) and by the
 * `unit` npm script, so a single root config is enough.
 */
const targets = {
  // main process + preload scripts run inside Electron's Node runtime
  main: { node: '24' },
  // unit tests run on the Node.js version that executes npm
  test: { node: 'current' },
  // the renderer bundle runs inside Electron's Chromium
  renderer: { chrome: '156' }
}

module.exports = function (api) {
  const env = api.env()
  const isTest = env === 'test'
  api.cache.using(() => env)

  return {
    presets: [
      ['@babel/preset-env', {
        targets: targets[env] || targets.renderer,
        // webpack understands ES modules natively, but mocha's require() does not
        modules: isTest ? 'commonjs' : false,
        bugfixes: true
      }],
      // babel strips the types (webpack + mocha both run through babel); the types
      // themselves are checked separately by `npm run typecheck` (vue-tsc)
      ['@babel/preset-typescript', {
        allowDeclareFields: true
      }]
    ],
    overrides: [
      {
        // single file components hand babel a `.vue` filename, so the typescript
        // preset has to be told to parse every extension, not just .ts
        test: /\.vue$/,
        presets: [
          ['@babel/preset-typescript', {
            allExtensions: true,
            allowDeclareFields: true
          }]
        ]
      }
    ]
  }
}
