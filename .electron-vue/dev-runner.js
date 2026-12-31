'use strict'

const chalk = require('chalk')
const electron = require('electron')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const webpack = require('webpack')
const WebpackDevServer = require('webpack-dev-server')
const webpackHotMiddleware = require('webpack-hot-middleware')
const HtmlWebpackPlugin = require('html-webpack-plugin')

const mainConfig = require('./webpack.main.config')
const rendererConfig = require('./webpack.renderer.config')

let electronProcess = null
let manualRestart = false
let hotMiddleware

function logStats (proc, data) {
  let log = ''

  log += chalk.yellow.bold(`┏ ${proc} Process ${new Array((19 - proc.length) + 1).join('-')}`)
  log += '\n\n'

  if (typeof data === 'object') {
    data.toString({
      colors: true,
      chunks: false
    }).split(/\r?\n/).forEach(line => {
      log += '  ' + line + '\n'
    })
  } else {
    log += `  ${data}\n`
  }

  log += '\n' + chalk.yellow.bold(`┗ ${new Array(28 + 1).join('-')}`) + '\n'

  console.log(log)
}

function startRenderer () {
  return new Promise((resolve, reject) => {
    rendererConfig.entry.renderer = [path.join(__dirname, 'dev-client')].concat(rendererConfig.entry.renderer)
    rendererConfig.mode = 'development'
    const compiler = webpack(rendererConfig)
    hotMiddleware = webpackHotMiddleware(compiler, {
      log: false,
      heartbeat: 2500
    })

    compiler.hooks.compilation.tap('compilation', compilation => {
      HtmlWebpackPlugin.getHooks(compilation).afterEmit.tapAsync('html-webpack-plugin-after-emit', (data, cb) => {
        hotMiddleware.publish({ action: 'reload' })
        cb()
      })
    })

    let firstBuild = true
    compiler.hooks.done.tap('done', stats => {
      logStats('Renderer', stats)

      if (firstBuild && !stats.hasErrors()) {
        firstBuild = false
        resolve()
      }
    })

    const server = new WebpackDevServer({
      static: {
        directory: path.join(__dirname, '../')
      },
      host: 'localhost',
      port: 9080,
      hot: false,
      devMiddleware: {
        stats: 'errors-warnings'
      },
      client: {
        overlay: false
      },
      setupMiddlewares (middlewares) {
        middlewares.unshift({
          name: 'webpack-hot-middleware',
          middleware: hotMiddleware
        })
        return middlewares
      }
    }, compiler)

    server.start().catch(reject)
  })
}

function startMain () {
  return new Promise((resolve, reject) => {
    mainConfig.entry.main = [path.join(__dirname, '../src/main/index.dev.ts')].concat(mainConfig.entry.main)
    mainConfig.mode = 'development'
    const compiler = webpack(mainConfig)

    compiler.hooks.watchRun.tapAsync('watch-run', (compilation, done) => {
      logStats('Main', chalk.white.bold('compiling...'))
      if (hotMiddleware) hotMiddleware.publish({ action: 'compiling' })
      done()
    })

    let first = true
    compiler.watch({}, (err, stats) => {
      if (err) {
        console.log(err)
        return reject(err)
      }

      logStats('Main', stats)

      if (electronProcess && electronProcess.kill) {
        manualRestart = true
        process.kill(electronProcess.pid)
        electronProcess = null
        startElectron()

        setTimeout(() => {
          manualRestart = false
        }, 5000)
      }

      if (first) {
        first = false
        resolve()
      }
    })
  })
}

/**
 * Chromium's Linux sandbox helper (`node_modules/electron/dist/chrome-sandbox`)
 * has to be owned by root with the setuid bit set (mode 4755). After a plain
 * `npm install` it belongs to the current user, and on distributions that also
 * restrict unprivileged user namespaces (Ubuntu 23.10+ ships an AppArmor rule
 * for exactly this) chromium can not fall back to its namespace sandbox, so it
 * aborts before the window opens:
 *
 *   The SUID sandbox helper binary was found, but is not configured correctly.
 *
 * A dev build does not need the sandbox, so use --no-sandbox instead of failing
 * to start. The message below explains how to restore the real sandbox.
 */
const SANDBOX_FIX = (
  'sudo chown root:root node_modules/electron/dist/chrome-sandbox && ' +
  'sudo chmod 4755 node_modules/electron/dist/chrome-sandbox'
)

const SANDBOX_FAILURE = (
  /SUID sandbox helper|No usable sandbox|without --no-sandbox/i
)

let electronSandboxDisabled = false
let electronFailureLog = ''

function sandboxHelperIsUsable () {
  if (process.platform !== 'linux') { return true }

  try {
    const helper = path.join(path.dirname(electron), 'chrome-sandbox')
    const stat = fs.statSync(helper)
    return (stat.uid === 0) && ((stat.mode & 0o4000) === 0o4000)
  } catch (err) {
    // no helper at all: chromium uses the namespace sandbox, which may still be
    // unavailable - the retry in startElectron() covers that case
    return true
  }
}

function disableSandbox (reason) {
  if (electronSandboxDisabled) { return }
  electronSandboxDisabled = true

  console.log(chalk.yellow.bold('  ! starting electron with --no-sandbox'))
  console.log(chalk.yellow(`    ${reason}`))
  console.log(chalk.yellow(`    to restore the sandbox: ${SANDBOX_FIX}`))
}

function startElectron () {
  if (process.env.NO_SANDBOX) {
    disableSandbox('NO_SANDBOX is set')
  } else if (!sandboxHelperIsUsable()) {
    disableSandbox('the chromium sandbox helper is not owned by root / not setuid')
  }

  let args = [
    '--inspect=5858',
    path.join(__dirname, '../dist/electron/main.js')
  ]

  // forward extra command line arguments when started through npm or yarn
  const execPath = process.env.npm_execpath || ''
  if (execPath.endsWith('yarn.js')) {
    args = args.concat(process.argv.slice(3))
  } else if (execPath.endsWith('npm-cli.js')) {
    args = args.concat(process.argv.slice(2))
  }

  if (electronSandboxDisabled) { args.push('--no-sandbox') }

  electronFailureLog = ''
  electronProcess = spawn(electron, args, {
    env: {
      ...process.env,
      // lets the preload resolve the project's node modules for the dev bundle
      BLOCKER_DEV_NODE_MODULES: path.join(__dirname, '../node_modules')
    }
  })

  electronProcess.stdout.on('data', data => {
    electronLog(data, 'blue')
  })
  electronProcess.stderr.on('data', data => {
    electronFailureLog += data.toString()
    electronLog(data, 'red')
  })

  electronProcess.on('close', () => {
    // the helper can be missing or usable while user namespaces are restricted,
    // in which case chromium only fails once it is launched - retry once
    if (
      !electronSandboxDisabled &&
      !manualRestart &&
      SANDBOX_FAILURE.test(electronFailureLog)
    ) {
      electronFailureLog = ''
      disableSandbox('chromium could not set up its sandbox on this system')
      startElectron()
      return
    }

    if (!manualRestart) process.exit()
  })
}

function electronLog (data, color) {
  let log = ''
  data = data.toString().split(/\r?\n/)
  data.forEach(line => {
    log += `  ${line}\n`
  })
  if (/[0-9A-z]+/.test(log)) {
    console.log(
      chalk[color].bold('┏ Electron -------------------') +
      '\n\n' +
      log +
      chalk[color].bold('┗ ----------------------------') +
      '\n'
    )
  }
}

function greeting () {
  console.log(chalk.yellow.bold('\n  electron-vue'))
  console.log(chalk.blue('  getting ready...') + '\n')
}

function init () {
  greeting()

  Promise.all([startRenderer(), startMain()])
    .then(() => {
      startElectron()
    })
    .catch(err => {
      console.error(err)
    })
}

init()
