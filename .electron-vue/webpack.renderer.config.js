'use strict'

process.env.BABEL_ENV = 'renderer'
process.env.TITLE = 'blocker'

const path = require('path')
const { dependencies } = require('../package.json')
const webpack = require('webpack')

const CopyWebpackPlugin = require('copy-webpack-plugin')
const HtmlWebpackPlugin = require('html-webpack-plugin')
const { VueLoaderPlugin } = require('vue-loader')

/**
 * Node modules that must be bundled by webpack instead of being left as
 * runtime `require()` calls (see `externals` below).
 */
// bundled instead of externalised: they must share the single vue runtime copy
// that ships inside renderer.js (an external vue-router would require vue from
// node_modules and get a second copy, breaking provide/inject)
const whiteListedModules = ['vue', 'vue-router', 'vuex']

const isProduction = process.env.NODE_ENV === 'production'

let rendererConfig = {
  mode: isProduction ? 'production' : 'development',
  devtool: isProduction ? false : 'eval-cheap-module-source-map',
  entry: {
    renderer: path.join(__dirname, '../src/renderer/main.ts')
  },
  externals: [
    ...Object.keys(dependencies || {}).filter(d => !whiteListedModules.includes(d))
  ],
  externalsType: 'commonjs',
  module: {
    rules: [
      {
        test: /\.scss$/,
        use: [
          'style-loader',
          { loader: 'css-loader', options: { importLoaders: 1 } },
          { loader: 'sass-loader', options: { sassOptions: { quietDeps: true } } }
        ]
      },
      {
        test: /\.sass$/,
        use: [
          'style-loader',
          { loader: 'css-loader', options: { importLoaders: 1 } },
          { loader: 'sass-loader', options: { sassOptions: { indentedSyntax: true, quietDeps: true } } }
        ]
      },
      {
        test: /\.css$/,
        use: [
          'style-loader',
          { loader: 'css-loader', options: { importLoaders: 1 } }
        ]
      },
      {
        test: /\.(js|ts)$/,
        use: 'babel-loader',
        exclude: /node_modules/
      },
      {
        test: /\.vue$/,
        use: 'vue-loader'
      },
      {
        test: /\.(png|jpe?g|gif|svg)$/i,
        type: 'asset',
        parser: { dataUrlCondition: { maxSize: 10000 } },
        generator: { filename: 'imgs/[name][ext]' }
      },
      {
        test: /\.(mp4|webm|ogg|mp3|wav|flac|aac)$/i,
        type: 'asset',
        parser: { dataUrlCondition: { maxSize: 10000 } },
        generator: { filename: 'media/[name][ext]' }
      },
      {
        test: /\.(woff2?|eot|ttf|otf)$/i,
        type: 'asset',
        parser: { dataUrlCondition: { maxSize: 10000 } },
        generator: { filename: 'fonts/[name][ext]' }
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
  plugins: [
    new VueLoaderPlugin(),
    // vue's esm-bundler build asks the bundler for these flags
    new webpack.DefinePlugin({
      __VUE_OPTIONS_API__: JSON.stringify(true),
      __VUE_PROD_DEVTOOLS__: JSON.stringify(false),
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: JSON.stringify(false)
    }),
    new HtmlWebpackPlugin({
      filename: 'index.html',
      template: path.resolve(__dirname, '../src/index.ejs'),
      title: process.env.TITLE,
      isElectron: true,
      minify: isProduction && {
        collapseWhitespace: true,
        removeAttributeQuotes: true,
        removeComments: true
      }
    })
  ],
  output: {
    filename: '[name].js',
    path: path.join(__dirname, '../dist/electron'),
    publicPath: ''
  },
  resolve: {
    alias: {
      '@': path.join(__dirname, '../src/renderer'),
      // runtime only: every template is compiled by vue-loader at build time.
      // (the full build drags @vue/compiler-* and @babel/parser into the bundle)
      vue$: 'vue/dist/vue.runtime.esm-bundler.js'
    },
    extensions: ['.ts', '.js', '.vue', '.json', '.css', '.node']
  },
  target: 'electron-renderer'
}

if (!isProduction) {
  rendererConfig.plugins.push(
    new webpack.HotModuleReplacementPlugin(),
    new webpack.DefinePlugin({
      __static: `"${path.join(__dirname, '../static').replace(/\\/g, '\\\\')}"`
    })
  )
}

if (isProduction) {
  rendererConfig.plugins.push(
    new CopyWebpackPlugin({
      patterns: [
        {
          from: path.join(__dirname, '../static'),
          to: path.join(__dirname, '../dist/electron/static'),
          globOptions: { ignore: ['.*'] },
          noErrorOnMissing: true
        }
      ]
    }),
    new webpack.DefinePlugin({
      'process.env.NODE_ENV': '"production"'
    })
  )
}

module.exports = rendererConfig
