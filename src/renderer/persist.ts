/**
 * Vuex persistence.
 *
 * Replaces `vuex-electron` (Vue 2 only) but keeps the exact same on-disk
 * format: `<userData>/vuex.json` holding `{ "state": <the whole vuex state> }`.
 * Existing user data loads without changes and older/newer versions of the app
 * keep reading each other's files (missing keys fall back to the defaults).
 */
import fs from 'fs'
import path from 'path'
import type { Store } from 'vuex'

const STORAGE_NAME = 'vuex'
const STORAGE_KEY = 'state'

function storageFile (): string {
  const remote = require('@electron/remote')
  const electronApp = remote.app || require('electron').app
  return path.join(electronApp.getPath('userData'), `${STORAGE_NAME}.json`)
}

function isPlainObject (value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === '[object Object]'
}

/**
 * Persisted values win, missing ones fall back to the defaults. Dictionaries
 * (rules, allowances, waits) are keyed by rule id, so *every* persisted key is
 * kept even though the default is an empty object.
 */
function mergeDefaults<T> (defaults: T, persisted: unknown): T {
  if (!isPlainObject(defaults) || !isPlainObject(persisted)) {
    return (persisted === undefined ? defaults : persisted) as T
  }

  const result: Record<string, unknown> = { ...defaults }
  for (const key of Object.keys(persisted)) {
    result[key] = key in result
      ? mergeDefaults((defaults as Record<string, unknown>)[key], persisted[key])
      : persisted[key]
  }

  return result as T
}

export function createPersistedState () {
  return (store: Store<any>): void => {
    let file: string | null = null

    try {
      file = storageFile()

      if (fs.existsSync(file)) {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
        const persisted = raw ? raw[STORAGE_KEY] : undefined

        if (isPlainObject(persisted)) {
          store.replaceState(mergeDefaults(store.state, persisted))
        }
      }
    } catch (err) {
      console.error('[store] unable to read the persisted state', err)
    }

    let failing = false

    store.subscribe((mutation, state) => {
      if (file === null) { return }

      try {
        const payload = JSON.stringify({ [STORAGE_KEY]: state }, null, '\t')
        // write + rename so a crash can not leave a truncated file behind
        const tmp = `${file}.tmp`
        fs.writeFileSync(tmp, payload)
        fs.renameSync(tmp, file)
        failing = false
      } catch (err) {
        if (!failing) {
          console.error('[store] unable to persist the state', err)
          failing = true
        }
      }
    })
  }
}

export default createPersistedState
