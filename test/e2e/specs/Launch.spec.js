'use strict'

/**
 * End to end smoke test: boots the built application inside Electron and checks
 * that it actually renders. This is the regression test for the
 * "everything builds but the window is blank / unstyled" class of bugs.
 *
 * Requires a display (or xvfb) and a built bundle: `npm run e2e`.
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const { expect } = require('chai')
const electronPath = require('electron')

const projectRoot = path.resolve(__dirname, '../../..')
const harness = path.join(projectRoot, 'test/e2e/harness.js')
const screenshotDir = path.join(projectRoot, 'test/e2e/screenshots')

function runApp () {
  const outFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'blocker-e2e-')), 'result.json')
  const args = [harness]

  // software rendering: the test only needs the compositor to produce frames
  args.unshift('--disable-gpu')
  if (typeof process.getuid === 'function' && process.getuid() === 0) {
    // chromium refuses to start its sandbox as root
    args.unshift('--no-sandbox')
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(electronPath, args, {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        LIVE: 'false',
        BLOCKER_APP_MAIN: path.join(projectRoot, 'dist/electron/main.js'),
        BLOCKER_E2E_OUT: outFile,
        BLOCKER_E2E_SCREENSHOTS: screenshotDir
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true
    })

    let logs = ''
    proc.stdout.on('data', data => { logs += data.toString() })
    proc.stderr.on('data', data => { logs += data.toString() })

    const timer = setTimeout(() => {
      signalGroup(proc, 'SIGKILL')
      reject(new Error(`the application did not finish in time\n${logs}`))
    }, 240000)

    proc.on('exit', code => {
      clearTimeout(timer)
      if (!fs.existsSync(outFile)) {
        return reject(new Error(`the application produced no result (exit ${code})\n${logs}`))
      }
      resolve(JSON.parse(fs.readFileSync(outFile, 'utf8')))
    })
  })
}

function signalGroup (proc, signal) {
  try {
    process.kill(-proc.pid, signal)
  } catch (err) {
    try { proc.kill(signal) } catch (err2) { /* already gone */ }
  }
}

describe('Launch', function () {
  this.timeout(300000)

  let result

  before(async () => {
    result = await runApp()
    expect(result.fatal).to.equal(undefined)
  })

  it('shows the proper application title', () => {
    expect(result.title).to.equal('blocker')
  })

  it('renders the tab bar with the three main tabs', () => {
    expect(result.tabs).to.deep.equal(['Programs', 'Rules', 'Settings'])
  })

  it('renders the programs view with the scanned processes', () => {
    expect(result.table.exists).to.equal(true)
    expect(result.table.hasTable).to.equal(true)
    expect(result.table.headers).to.include('Application')
    expect(result.table.headers).to.include('Block')
    expect(result.store.tasks).to.be.greaterThan(1)
    expect(result.store.tableLoading).to.equal(false)
    expect(result.table.rows).to.be.greaterThan(1)
  })

  it('exports a working vuex store', () => {
    expect(result.store.hasStore).to.equal(true)
    expect(result.store.rules).to.equal(0)
  })

  it('loads the bundled fonts', () => {
    expect(result.fonts.abel).to.equal(true)
    expect(result.fonts.staatliches).to.equal(true)
    expect(result.fonts.tabHeader).to.contain('Staatliches')
    expect(result.fonts.body).to.contain('Abel')
  })

  it('applies the compiled bulma/buefy stylesheet', () => {
    expect(result.styles.progressBackground).to.equal('rgb(220, 223, 230)')
    expect(result.styles.tabsDisplay).to.equal('flex')
    expect(result.styles.htmlOverflowY).to.equal('auto')
    expect(result.styles.blockedOpacity).to.equal('0.95')
  })

  it('captures a screenshot of the rendered application', () => {
    expect(result.screenshotBytes).to.be.greaterThan(1000)
    expect(fs.existsSync(result.screenshot)).to.equal(true)
  })
})
