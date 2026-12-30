'use strict'

const Vuex = require('vuex')

const stateModule = require('@/store/modules/state').default
const tasksModule = require('@/store/modules/tasks').default

function clone (value) {
  return JSON.parse(JSON.stringify(value))
}

/** vuex modules may declare their state as a factory (vuex 4 style) */
function cloneState (module) {
  return clone(typeof module.state === 'function' ? module.state() : module.state)
}

function makeModule (module) {
  return {
    state: cloneState(module),
    mutations: module.mutations,
    actions: module.actions,
    getters: module.getters
  }
}

function initialState () {
  return cloneState(stateModule)
}

/**
 * A fresh store per test: the real modules, but with cloned state so mutations
 * do not leak between specs.
 */
function makeStore (stateOverrides) {
  const stateOptions = makeModule(stateModule)
  stateOptions.state = Object.assign(stateOptions.state, clone(stateOverrides || {}))

  return new Vuex.Store({
    modules: {
      state: stateOptions,
      tasks: makeModule(tasksModule)
    }
  })
}

module.exports = { makeStore, initialState }
