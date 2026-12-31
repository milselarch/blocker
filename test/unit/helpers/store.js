'use strict'

const Vue = require('vue')
const Vuex = require('vuex')

const stateModule = require('@/store/modules/state.js').default
const tasksModule = require('@/store/modules/tasks.js').default

Vue.use(Vuex)

function clone (value) {
  return JSON.parse(JSON.stringify(value))
}

function makeModule (module) {
  return {
    state: clone(module.state),
    mutations: module.mutations,
    actions: module.actions,
    getters: module.getters
  }
}

function initialState () {
  return clone(stateModule.state)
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
