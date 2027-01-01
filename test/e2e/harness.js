'use strict'

/**
 * Electron entry point used by the end to end tests.
 *
 * It boots the real, built application (`dist/electron/main.js`) and afterwards
 * inspects the window it created: DOM queries, computed styles, loaded fonts
 * and a screenshot. The results are written as JSON so the mocha spec (which
 * runs on plain node) can assert on them.
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { app, BrowserWindow } = require('electron')

const appMain = process.env.BLOCKER_APP_MAIN
const outFile = process.env.BLOCKER_E2E_OUT
const screenshotRoot = process.env.BLOCKER_E2E_SCREENSHOTS

if (!appMain || !outFile) {
  console.error('BLOCKER_APP_MAIN and BLOCKER_E2E_OUT must be set')
  process.exit(2)
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// never read or write the real user state from a test run
const userDataDir = process.env.BLOCKER_E2E_USERDATA ||
  fs.mkdtempSync(path.join(os.tmpdir(), 'blocker-e2e-'))
if (process.env.BLOCKER_E2E_USERDATA) {
  fs.mkdirSync(userDataDir, { recursive: true })
}
app.setPath('userData', userDataDir)

// specs that need the real process scanner set BLOCKER_E2E_FAKE_TASKS=0
const fakeTasks = process.env.BLOCKER_E2E_FAKE_TASKS !== '0'
const scenarioFile = process.env.BLOCKER_E2E_SCRIPT

const diagnostics = []

const INSPECT = `(() => {
  const root = document.querySelector('#app')
  // vue 3 exposes the app instance on the mount container
  const app = root && root.__vue_app__
  const vm = app ? { $store: app.config.globalProperties.$store } : null
  const style = (selector, property) => {
    const el = document.querySelector(selector)
    return el ? getComputedStyle(el).getPropertyValue(property) : null
  }
  return {
    title: document.title,
    tabs: Array.from(document.querySelectorAll('.tabs .tab-head-name')).map(el => el.textContent.trim()),
    table: {
      exists: !!document.querySelector('.tasks-table'),
      hasTable: !!document.querySelector('.tasks-table table'),
      headers: Array.from(document.querySelectorAll('.tasks-table th')).map(el => el.textContent.trim()),
      rows: document.querySelectorAll('.tasks-table tbody tr').length
    },
    fonts: {
      abel: document.fonts.check('16px Abel'),
      staatliches: document.fonts.check('16px Staatliches'),
      tabHeader: style('.tab-head-name', 'font-family'),
      body: style('body *', 'font-family')
    },
    styles: {
      progressBackground: style('#progress', 'background-color'),
      progressHeight: style('#progress', 'height'),
      tabsDisplay: style('.tabs', 'display'),
      htmlOverflowY: style('html', 'overflow-y'),
      blockedOpacity: style('.blocked', 'opacity')
    },
    store: vm && vm.$store ? {
      hasStore: true,
      rules: vm.$store.state.state.rules.length,
      tasks: vm.$store.getters.tasks.length,
      tableLoading: document.querySelector('.tasks-table')
        ? document.querySelector('.tasks-table').classList.contains('is-loading')
        : null
    } : { hasStore: false }
  }
})()`

function write (data) {
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2))
}

function withTimeout (promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((resolve, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms))
  ])
}

async function waitFor (condition, timeout, label) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    let value = false
    try {
      value = await condition()
    } catch (err) {
      diagnostics.push(`${label}: ${err.message}`)
    }
    if (value) return value
    await sleep(500)
  }
  throw new Error(`timed out waiting for ${label}`)
}

async function inspect (win) {
  const result = await withTimeout(win.webContents.executeJavaScript(INSPECT), 30000, 'dom inspection')

  // write the DOM results first: a slow/disabled compositor must not hide them
  write(result)

  if (screenshotRoot) {
    try {
      fs.mkdirSync(screenshotRoot, { recursive: true })
      const image = await withTimeout(win.webContents.capturePage(), 30000, 'screenshot')
      const file = path.join(screenshotRoot, 'launch.png')
      fs.writeFileSync(file, image.toPNG())
      result.screenshot = file
      result.screenshotBytes = fs.statSync(file).size
    } catch (err) {
      result.screenshotError = err.message
    }
  }

  write(result)
  return result
}

// boot the real application (it registers its own `ready` handler)
require(appMain)

app.on('browser-window-created', (event, win) => {
  win.webContents.on('did-fail-load', (e, code, description, url) => {
    diagnostics.push(`did-fail-load ${code} ${description} ${url}`)
  })
  win.webContents.on('render-process-gone', (e, details) => {
    diagnostics.push(`render-process-gone ${JSON.stringify(details)}`)
  })
})

app.whenReady().then(async () => {
  try {
    const win = await waitFor(() => BrowserWindow.getAllWindows()[0], 120000, 'the application window')

    await waitFor(
      () => win.webContents.executeJavaScript('!!document.querySelector("#app .tasks-table")'),
      120000,
      'the vue application to mount'
    )

    // give the store, the render loops and the stylesheets time to settle
    await sleep(3000)

    if (fakeTasks) {
      // feed the process scanner some fake tasks so the table actually renders
      await win.webContents.executeJavaScript(`(() => {
        const store = document.querySelector('#app').__vue_app__.config.globalProperties.$store
      store._actions.updater = [() => Promise.resolve([])]
        return true
      })()`)
      // let an already running scan finish before we replace its result
      await sleep(1500)

      await win.webContents.executeJavaScript(`(() => {
        const store = document.querySelector('#app').__vue_app__.config.globalProperties.$store
        store.commit('setNewTasks', [
          { name: 'Visual Studio Code', program: 'code', CPU: 42, pid: 1001, platform: process.platform },
          { name: 'Mozilla Firefox', program: 'firefox', CPU: 12, pid: 1002, platform: process.platform }
        ])
        return true
      })()`)
      await sleep(1500)
    }

    let scenario = null
    let scenarioError = null
    if (scenarioFile) {
      const body = fs.readFileSync(scenarioFile, 'utf8')
      try {
        scenario = await withTimeout(
          win.webContents.executeJavaScript(`(async () => { ${body} })()`),
          120000,
          'the scenario'
        )
      } catch (err) {
        scenarioError = err.message
        diagnostics.push(`scenario: ${err.message}`)
      }
    }

    const result = await inspect(win)
    if (scenario !== null) { result.scenario = scenario }
    if (scenarioError !== null) { result.scenarioError = scenarioError }
    result.diagnostics = diagnostics
    result.userData = userDataDir
    write(result)
    app.exit(0)
  } catch (err) {
    write({ fatal: err.message, diagnostics })
    app.exit(1)
  }
})
