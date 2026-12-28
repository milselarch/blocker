'use strict'

process.env.NODE_ENV = 'production'
process.env.LIVE = 'false'
// LIVE will be null when packaged by electron packager

const chalk = require('chalk')
const fs = require('fs')
const path = require('path')
const webpack = require('webpack')

const mainConfig = require('./webpack.main.config')
const rendererConfig = require('./webpack.renderer.config')

const doneLog = chalk.bgGreen.white(' DONE ') + ' '
const errorLog = chalk.bgRed.white(' ERROR ') + ' '
const okayLog = chalk.bgBlue.white(' OKAY ') + ' '
const isCI = process.env.CI || false

const rootDir = path.resolve(__dirname, '..')

if (process.env.BUILD_TARGET === 'clean') clean()
else build()

function clean () {
  for (const file of fs.readdirSync(path.join(rootDir, 'build'))) {
    if (file === 'icons') continue
    fs.rmSync(path.join(rootDir, 'build', file), { recursive: true, force: true })
  }
  console.log(`\n${doneLog}\n`)
  process.exit()
}

async function build () {
  greeting()

  fs.rmSync(path.join(rootDir, 'dist/electron'), { recursive: true, force: true })
  fs.mkdirSync(path.join(rootDir, 'dist/electron'), { recursive: true })
  fs.writeFileSync(path.join(rootDir, 'dist/electron/.gitkeep'), '')

  let results = ''

  try {
    results += await pack('main', mainConfig) + '\n\n'
    results += await pack('renderer', rendererConfig) + '\n\n'
  } catch (err) {
    console.log(`\n  ${errorLog}failed to build the application`)
    console.error(`\n${err}\n`)
    process.exit(1)
  }

  console.log(`\n\n${results}`)
  console.log(`${okayLog}take it away ${chalk.yellow('`electron-builder`')}\n`)
  process.exit()
}

function pack (name, config) {
  return new Promise((resolve, reject) => {
    config.mode = 'production'
    webpack(config, (err, stats) => {
      if (err) return reject(err.stack || err)

      if (stats.hasErrors()) {
        return reject(stats.toString({ chunks: false, colors: true }))
      }

      resolve(stats.toString({ chunks: false, colors: true }))
    })
  }).then(result => {
    console.log(`${doneLog}${name} process built`)
    return result
  }).catch(err => {
    console.log(`\n  ${errorLog}${name} process failed`)
    throw err
  })
}

function greeting () {
  if (isCI) {
    console.log(chalk.yellow.bold('\n  lets-build'))
  } else {
    console.log(chalk.yellow.bold('\n  lets-build\n'))
  }
}
