'use strict'

/**
 * Boots the built application inside electron (through test/e2e/harness.js) and
 * returns the JSON it reported. Shared by the end to end specs.
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const electronPath = require('electron')

const projectRoot = path.resolve(__dirname, '../..')
const harness = path.join(projectRoot, 'test/e2e/harness.js')
const screenshotDir = path.join(projectRoot, 'test/e2e/screenshots')

function runApp (options = {}) {
  const outFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'blocker-e2e-')), 'result.json')

  // the sandbox is disabled on purpose: CI runners and containers rarely have
  // a correctly installed setuid helper (chrome-sandbox owned by root, mode
  // 4755) and chromium aborts instead of falling back. The profile used here is
  // a throwaway anyway, so this is safe.
  const args = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    // software rendering is enough to produce the frames we assert on
    '--disable-gpu',
    harness
  ]

  return new Promise((resolve, reject) => {
    let settled = false
    let timer = null

    const finish = (callback, value) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      callback(value)
    }

    const proc = spawn(electronPath, args, {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        LIVE: 'false',
        BLOCKER_APP_MAIN: path.join(projectRoot, 'dist/electron/main.js'),
        BLOCKER_E2E_OUT: outFile,
        BLOCKER_E2E_SCREENSHOTS: screenshotDir,
        ...(options.env || {})
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true
    })

    let logs = ''
    proc.stdout.on('data', data => { logs += data.toString() })
    proc.stderr.on('data', data => { logs += data.toString() })

    proc.on('error', err => {
      finish(reject, new Error(`could not start electron: ${err.message}\n${logs}`))
    })

    timer = setTimeout(() => {
      signalGroup(proc, 'SIGKILL')
      finish(reject, new Error(`the application did not finish in time\n${logs}`))
    }, options.timeout || 240000)

    proc.on('exit', code => {
      if (!fs.existsSync(outFile)) {
        return finish(reject, new Error(`the application produced no result (exit ${code})\n${logs}`))
      }

      try {
        const parsed = JSON.parse(fs.readFileSync(outFile, 'utf8'))
        if (options.withLogs) { parsed.appLog = logs.slice(-20000) }
        finish(resolve, parsed)
      } catch (err) {
        finish(reject, new Error(`could not read the application result: ${err.message}\n${logs}`))
      }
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


module.exports = { runApp, projectRoot, harness, screenshotDir }
