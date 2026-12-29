import path from 'path'
import { loadWithMocks, forget } from '../helpers/modules'

const PRELOAD = path.join(__dirname, '../../../src/main/preload.js')

function loadPreload ({ electron, remote, remoteThrows, requireImpl }) {
  const mocks = { electron }
  if (remoteThrows) {
    // a broken/missing @electron/remote install
    mocks['@electron/remote'] = { $throws: remoteThrows }
  } else if (remote !== undefined) {
    mocks['@electron/remote'] = remote
  }

  const originalRequire = global.require
  if (requireImpl) { global.require = requireImpl }

  try {
    loadWithMocks(PRELOAD, mocks, [PRELOAD])
  } catch (err) {
    delete require.cache[require.resolve(PRELOAD)]
    throw err
  }

  return { restoreRequire: () => { global.require = originalRequire } }
}

describe('main/preload', () => {
  const originalDevModules = process.env.BLOCKER_DEV_NODE_MODULES
  const originalRequire = global.require

  beforeEach(() => {
    delete process.env.BLOCKER_DEV_NODE_MODULES
  })

  afterEach(() => {
    forget(PRELOAD)
    global.require = originalRequire
    if (originalDevModules === undefined) {
      delete process.env.BLOCKER_DEV_NODE_MODULES
    } else {
      process.env.BLOCKER_DEV_NODE_MODULES = originalDevModules
    }
  })

  it('restores the legacy electron.remote property', () => {
    const remote = { getCurrentWindow: () => 'window' }
    const electron = {}

    loadPreload({ electron, remote })

    expect(electron.remote).to.equal(remote)
  })

  it('keeps an existing electron.remote untouched', () => {
    const existing = { already: true }
    const electron = { remote: existing }

    loadPreload({ electron, remote: { shouldNotBeUsed: true } })

    expect(electron.remote).to.equal(existing)
  })

  it('reports a missing @electron/remote instead of crashing', () => {
    const electron = {}
    const errors = []
    const originalError = console.error
    console.error = (...args) => errors.push(args)

    try {
      loadPreload({ electron, remoteThrows: new Error('Cannot find module') })
    } finally {
      console.error = originalError
    }

    expect(errors).to.have.length(1)
    expect(String(errors[0][0])).to.contain('unable to expose @electron/remote')
    expect(electron.remote).to.equal(undefined)
  })

  it('leaves the page require alone without BLOCKER_DEV_NODE_MODULES', () => {
    const pageRequire = () => 'page'
    global.require = pageRequire

    loadPreload({ electron: {}, remote: {} })

    expect(global.require).to.equal(pageRequire)
  })

  it('resolves packages of the project in development', () => {
    process.env.BLOCKER_DEV_NODE_MODULES = '/project/node_modules'

    const calls = []
    const pageRequire = (request) => {
      calls.push(request)
      if (request === 'electron-store') { throw new Error('not found') }
      return `resolved:${request}`
    }
    global.require = pageRequire

    loadPreload({ electron: {}, remote: {} })

    expect(global.require('vue')).to.equal('resolved:vue')
    expect(global.require('electron-store')).to.equal(
      'resolved:/project/node_modules/electron-store'
    )
    expect(calls).to.deep.equal(['vue', 'electron-store', '/project/node_modules/electron-store'])
  })

  it('does not retry relative or absolute requests', () => {
    process.env.BLOCKER_DEV_NODE_MODULES = '/project/node_modules'

    const pageRequire = (request) => {
      const err = new Error(`cannot find ${request}`)
      err.code = 'MODULE_NOT_FOUND'
      throw err
    }
    global.require = pageRequire

    loadPreload({ electron: {}, remote: {} })

    expect(() => global.require('./local.js')).to.throw()
    expect(() => global.require('/etc/passwd')).to.throw()
  })
})
