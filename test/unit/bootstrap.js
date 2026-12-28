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
  extensions: ['.js'],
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
