'use strict'

process.env.BABEL_ENV = 'main'
process.env.TITLE = 'blocker'

const path = require('path')
const { dependencies } = require('../package.json')
const webpack = require('webpack')

const CopyWebpackPlugin = require('copy-webpack-plugin')

const rootDir = path.resolve(__dirname, '..')
const isProduction = process.env.NODE_ENV === 'production'

let mainConfig = {
  mode: isProduction ? 'production' : 'development',
  entry: {
    main: path.join(__dirname, '../src/main/index.js'),
    // separate preload bundle: runs in the renderer process, see src/main/preload.js
    preload: path.join(__dirname, '../src/main/preload.js')
  },
  externals: [
    ...Object.keys(dependencies || {}),
    // subpath of @electron/remote that is only valid in the main process
    '@electron/remote/main'
  ],
  externalsType: 'commonjs',
  module: {
    rules: [
      {
        test: /\.js$/,
        use: 'babel-loader',
        exclude: /node_modules/
      }
    ]
  },
  node: {
    // keep `__dirname`/`__filename` as the *runtime* values of the emitted bundle.
    // (`true` would inline the source-relative dirname - e.g. "src/main" - which makes
    //  the BrowserWindow preload path relative and Electron silently refuses to load it.)
    __dirname: false,
    __filename: false
  },
  output: {
    filename: '[name].js',
    libraryTarget: 'commonjs2',
    path: path.join(__dirname, '../dist/electron')
  },
  plugins: [
    new CopyWebpackPlugin({
      patterns: [
        { from: path.join(rootDir, 'static'), to: path.join(__dirname, '../dist/electron/static'), noErrorOnMissing: true }
      ]
    })
  ],
  resolve: {
    extensions: ['.js', '.json', '.node']
  },
  target: 'electron-main'
}

/**
 * Adjust mainConfig for development settings
 */
if (!isProduction) {
  mainConfig.plugins.push(
    new webpack.DefinePlugin({
      __static: `"${path.join(__dirname, '../static').replace(/\\/g, '\\\\')}"`
    })
  )
}

/**
 * Adjust mainConfig for production settings
 */
if (isProduction) {
  mainConfig.plugins.push(
    new webpack.DefinePlugin({
      'process.env.NODE_ENV': '"production"'
    })
  )
}

module.exports = mainConfig
