import TaskGrabber from '@/components/TaskGrabber.js'
// const _ = require('lodash');

const state = {
  // list of running system processes / tasks
  tasks: [],
  taskTimestamp: 0,
  prevTasks: [],
  prevTaskTimestamp: 0
}

const mutations = {
  setNewTasks: (state, newTasks) => {
    state.prevTasks = [] // dont need this anymore
    state.prevTaskTimestamp = state.taskTimestamp
    state.tasks = []
    state.tasks = newTasks
    state.taskTimestamp = (new Date()).getTime()
  }
}

const actions = {
  updater: async (context) => {
    let newTasks = []

    // a broken process scanner (ps missing flags, permissions, ...) must not
    // take the blocking loops down with it, so report an empty scan instead
    try {
      newTasks = await TaskGrabber.getAll()
    } catch (err) {
      console.error('[tasks] unable to scan the running processes', err)
      return newTasks
    }

    // console.log('GRABBED TASKS', newTasks)
    context.commit('setNewTasks', newTasks)
    return newTasks
  }
}

const getters = {
  tasks: (state) => {
    return state.tasks
  }
}

export default {
  state,
  mutations,
  actions,
  getters
}
