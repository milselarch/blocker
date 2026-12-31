import path from 'path'
import { loadWithMocks, forget } from '../helpers/modules'

const MAIN = path.join(__dirname, '../../../src/main/index.js')
const REMOTE_MAIN = '@electron/remote/main'

function makeElectronStub () {
  const appEvents = {}
  const windows = []
  const permissionHandlers = []

  class BrowserWindow {
    constructor (options) {
      this.options = options
      this.webContents = { id: windows.length, openDevTools () {}, focus () {} }
      this.windowEvents = {}
      this.minimized = 0
      this.loadedURL = null
      this.loadedFile = null
      windows.push(this)
    }

    on (event, handler) { this.windowEvents[event] = handler }
    loadURL (url) { this.loadedURL = url }
    loadFile (file) { this.loadedFile = file }
    minimize () { this.minimized += 1 }
    focus () {}

    static getAllWindows () { return windows }
  }

  return {
    app: {
      on (event, handler) { appEvents[event] = handler },
      whenReady: () => Promise.resolve(),
      quit () {},
      getPath: () => '/tmp/blocker-unit-test',
      events: appEvents
    },
    BrowserWindow,
    session: {
      defaultSession: {
        setPermissionRequestHandler (handler) { permissionHandlers.push(handler) }
      }
    },
    windows,
    permissionHandlers
  }
}

function withEnv (env, fn) {
  const saved = {}
  Object.keys(env).forEach(key => {
    saved[key] = process.env[key]
    if (env[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = env[key]
    }
  })

  try {
    return fn()
  } finally {
    Object.keys(saved).forEach(key => {
      if (saved[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = saved[key]
      }
    })
  }
}

/**
 * Loads the real main process module against the electron stub and (unless
 * `open` is false) runs its `ready` handler, i.e. opens the window.
 */
function boot ({ nodeEnv = 'production', live = undefined, open = true } = {}) {
  const electron = makeElectronStub()

  // the module destructures the imports, so these must not rely on `this`
  const remoteMain = { initializeCalls: 0, enabled: [] }
  remoteMain.initialize = () => { remoteMain.initializeCalls += 1 }
  remoteMain.enable = (webContents) => { remoteMain.enabled.push(webContents) }

  // NODE_ENV/LIVE are read while the window is created, so they have to be set
  // both for the import and for the ready handler
  withEnv({ NODE_ENV: nodeEnv, LIVE: live }, () => {
    loadWithMocks(MAIN, {
      electron,
      [REMOTE_MAIN]: remoteMain
    }, [MAIN])

    if (open) { electron.app.events.ready() }
  })

  return { electron, remoteMain, window: electron.windows[0] }
}

function createWindow (options) {
  return boot(options)
}

describe('main process', () => {
  afterEach(() => { forget(MAIN) })

  it('initialises @electron/remote before opening a window', () => {
    const { remoteMain, window } = createWindow()

    expect(remoteMain.initializeCalls).to.equal(1)
    expect(remoteMain.enabled).to.deep.equal([window.webContents])
  })

  it('opens the application window with node integration', () => {
    const { window } = createWindow()

    expect(window.options.width).to.equal(1000)
    expect(window.options.height).to.equal(600)
    expect(window.options.useContentSize).to.equal(true)
    expect(window.options.icon).to.contain('images')
    expect(window.options.webPreferences).to.include({
      nodeIntegration: true,
      contextIsolation: false,
      sandbox: false
    })
  })

  it('points the preload script at the file next to the main bundle', () => {
    const { window } = createWindow()
    const preload = window.options.webPreferences.preload

    expect(path.isAbsolute(preload)).to.equal(true)
    expect(path.basename(preload)).to.equal('preload.js')
    // both are emitted into dist/electron, next to each other
    expect(path.dirname(preload)).to.equal(path.join(__dirname, '../../../src/main'))
  })

  it('loads the dev server while developing', () => {
    const { window } = createWindow({ nodeEnv: 'development' })

    expect(window.loadedURL).to.equal('http://localhost:9080')
    expect(window.loadedFile).to.equal(null)
  })

  it('loads the packaged page in production', () => {
    const { window } = createWindow({ nodeEnv: 'production' })

    expect(window.loadedURL).to.equal(null)
    expect(path.basename(window.loadedFile)).to.equal('index.html')
    // index.html and main.js are emitted into the same directory
    expect(path.dirname(window.loadedFile)).to.equal(path.join(__dirname, '../../../src/main'))
  })

  it('only allows media permissions for the renderer', () => {
    const { electron } = createWindow()

    expect(electron.permissionHandlers).to.have.length(1)

    const decisions = []
    electron.permissionHandlers[0](electron.windows[0].webContents, 'media', (granted) => {
      decisions.push(granted)
    })
    electron.permissionHandlers[0](electron.windows[0].webContents, 'geolocation', (granted) => {
      decisions.push(granted)
    })

    expect(decisions).to.deep.equal([true, false])
  })

  // the close handler reads the environment when it runs, exactly like the
  // packaged app does
  const closeWindow = (window, env) => {
    let prevented = false
    withEnv(env, () => {
      window.windowEvents.close({ preventDefault: () => { prevented = true } })
    })
    return prevented
  }

  it('hides instead of closing the window in production', () => {
    const { window } = createWindow({ nodeEnv: 'production' })

    expect(closeWindow(window, { NODE_ENV: 'production' })).to.equal(true)
    expect(window.minimized).to.equal(1)
  })

  it('hides the window in live mode', () => {
    const { window } = createWindow({ nodeEnv: undefined, live: 'true' })

    expect(closeWindow(window, { NODE_ENV: undefined, LIVE: 'true' })).to.equal(true)
    expect(window.minimized).to.equal(1)
  })

  it('closes the window while developing', () => {
    const { window } = createWindow({ nodeEnv: 'development' })

    expect(closeWindow(window, { NODE_ENV: 'development', LIVE: undefined })).to.equal(false)
    expect(window.minimized).to.equal(0)
  })

  it('quits when the last window closes', () => {
    const { electron } = boot({ nodeEnv: 'production', open: false })
    let quit = false
    const originalQuit = electron.app.quit

    expect(electron.app.events['window-all-closed']).to.be.a('function')

    electron.app.quit = () => { quit = true }
    try {
      electron.app.events['window-all-closed']()
    } finally {
      electron.app.quit = originalQuit
    }

    expect(quit).to.equal(process.platform !== 'darwin')
  })

  it('reopens the window on activate when it was closed', () => {
    const { electron, window } = createWindow()

    expect(electron.windows).to.have.length(1)

    // closing the window clears the module's reference to it
    window.windowEvents.closed()
    electron.app.events.activate()

    expect(electron.windows).to.have.length(2)
  })

  it('focuses the existing window on activate', () => {
    const { electron } = createWindow()

    electron.app.events.activate()

    expect(electron.windows).to.have.length(1)
  })
})
