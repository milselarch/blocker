'use strict'

const chalk = require('chalk')
const electron = require('electron')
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
    mainConfig.entry.main = [path.join(__dirname, '../src/main/index.dev.js')].concat(mainConfig.entry.main)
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

function startElectron () {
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

  if (process.env.NO_SANDBOX) args.push('--no-sandbox')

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
    electronLog(data, 'red')
  })

  electronProcess.on('close', () => {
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
