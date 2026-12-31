/**
 * This file is used specifically and only for development. It opens the
 * dev tools of every window that gets created, then boots the app.
 */
import { app } from 'electron'

app.on('browser-window-created', (event, window) => {
  window.webContents.openDevTools({ mode: 'detach' })
})

// boot the app
import './index'
