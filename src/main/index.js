'use strict'

import { app, BrowserWindow, session } from 'electron'
import { initialize as initializeRemote, enable as enableRemote } from '@electron/remote/main'
import path from 'path'

const DEBUG = false

/**
 * Set `__static` path to static files in production
 * https://simulatedgreg.gitbooks.io/electron-vue/content/en/using-static-assets.html
 */
global.__static = path.join(__dirname, 'static').replace(/\\/g, '\\\\')
global.ARGV = process.argv

const iconPath = path.resolve(__static, 'images/icon-border.png')

/**
 * `@electron/remote` restores the `remote` module that the renderer code was
 * written against. It has to be initialised in the main process before any
 * renderer requires it, and enabled per `webContents` once a window exists.
 */
initializeRemote()

/**
 * The remote rules hand out allowance through QR codes that are read with the
 * machine's camera, so the renderer needs access to a media device. Electron
 * asks the main process before granting that; be explicit about it (and deny
 * everything the app has no use for) instead of relying on platform defaults.
 */
function configurePermissions () {
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      // electron passes `granted` as the first argument, unlike the (error, result)
      // convention the lint rule enforces
      // eslint-disable-next-line standard/no-callback-literal
      callback(permission === 'media')
    }
  )
}

let mainWindow

function createWindow () {
  /**
   * Initial window options
   */
  mainWindow = new BrowserWindow({
    height: 600,
    useContentSize: true,
    width: 1000,
    icon: iconPath,
    webPreferences: {
      // the renderer scans processes, reads/writes the window state and talks
      // to native node modules directly, so it needs the full node API
      nodeIntegration: true,
      contextIsolation: false,
      sandbox: false,
      preload: path.join(__dirname, 'preload.js')
    }
  })

  enableRemote(mainWindow.webContents)

  setTimeout(() => {
    if (DEBUG && process.env.NODE_ENV === 'development') {
      mainWindow.webContents.once('dom-ready', () => {
        return mainWindow.webContents.openDevTools()
      })
    }
  }, 1000)

  mainWindow.on('close', (e) => {
    // mainWindow.hide()
    if (!DEBUG && (
      (process.env.NODE_ENV === 'production') ||
      (process.env.LIVE === 'true')
    )) {
      e.preventDefault()
      mainWindow.minimize()
      console.log('Window hiddnen')
      return false
    }
  })

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:9080')
  } else {
    mainWindow.loadFile(path.join(__dirname, 'index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.on('ready', () => {
  configurePermissions()
  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow()
  }
})

/**
 * Auto Updater
 *
 * Uncomment the following code below and install `electron-updater` to
 * support auto updating. Code Signing with a valid certificate is required.
 * https://simulatedgreg.gitbooks.io/electron-vue/content/en/using-electron-builder.html#auto-updating
 */

/*
import { autoUpdater } from 'electron-updater'

autoUpdater.on('update-downloaded', () => {
  autoUpdater.quitAndInstall()
})

app.on('ready', () => {
  if (process.env.NODE_ENV === 'production') autoUpdater.checkForUpdates()
})
 */
