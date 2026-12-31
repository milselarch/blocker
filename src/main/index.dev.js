/**
 * This file is used specifically and only for development. It opens the
 * dev tools of every window that gets created.
 */

/* eslint-disable */

const { app, BrowserWindow } = require('electron')

app.on('browser-window-created', (event, window) => {
  window.webContents.openDevTools({ mode: 'detach' })
})

// Require `main` process to boot app
require('./index')
