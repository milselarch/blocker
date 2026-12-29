'use strict'

/**
 * Helpers to write the persisted vuex state (`userData/vuex.json`) before the
 * app boots, so end to end specs can start from known rules.
 */
const fs = require('fs')
const os = require('os')
const path = require('path')

function makeUserDataDir () {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'blocker-e2e-data-'))
}

function stateFile (dir) {
  return path.join(dir, 'vuex.json')
}

function makeState (rules, overrides = {}) {
  return {
    lastTimeUpdated: Date.now(),
    blockAllowances: {},
    qrcodeTimestamps: {},
    optInPomodoros: {},
    lastUsage: false,
    rules,
    unlockWaitTimes: {},
    unlockWaits: {},
    firstOpened: Date.now(),
    pomodoroNo: -1,
    pomodoroStart: 0,
    pomodoroTitle: '',
    // the migration flag: a fresh install is already "version 7"
    version7: true,
    passhash: false,
    killMultiMonitor: false,
    audioLevel: 50,
    ...overrides
  }
}

function writeState (dir, rules, overrides = {}) {
  const state = makeState(rules, overrides)
  fs.writeFileSync(stateFile(dir), JSON.stringify({
    state: {
      state,
      tasks: { tasks: [], taskTimestamp: 0, prevTasks: [], prevTaskTimestamp: 0 }
    }
  }, null, 2))
  return state
}

function readState (dir) {
  return JSON.parse(fs.readFileSync(stateFile(dir), 'utf8')).state.state
}

function taskRule (overrides = {}) {
  return {
    ruleType: 'TASK',
    platform: process.platform,
    blockDuration: 120,
    lockTime: 300,
    timestamp: Date.now(),
    locked: false,
    ID: `e2e-task-${Math.random().toString(16).slice(2, 10)}`,
    saved: true,
    name: 'Visual Studio Code',
    nameType: 'text',
    programName: 'code',
    programType: 'text',
    onlyActiveUsage: false,
    enableAllowance: false,
    dailyAllowance: 1800,
    maxAllowance: 3600,
    ...overrides
  }
}

function writeScenario (dir, body) {
  const file = path.join(dir, 'scenario.js')
  fs.writeFileSync(file, body)
  return file
}

module.exports = { makeUserDataDir, writeState, readState, taskRule, writeScenario, stateFile }
