import Vuex from 'vuex'
import { loadWithStubs, forget } from '../helpers/modules'

const TASKS = '@/store/modules/tasks'
const GRABBER = '@/components/TaskGrabber'

const scanned = [
  { name: 'code', program: 'code', pid: 1, CPU: 4, platform: 'linux' },
  { name: 'firefox', program: 'firefox', pid: 2, CPU: 2, platform: 'linux' }
]

function makeStore () {
  const tasksModule = loadWithStubs(TASKS, {
    [GRABBER]: { getAll: () => Promise.resolve(scanned) }
  }, [TASKS])

  const module = tasksModule.default || tasksModule
  const state = JSON.parse(JSON.stringify(
    typeof module.state === 'function' ? module.state() : module.state
  ))

  return new Vuex.Store({
    modules: {
      tasks: { state, mutations: module.mutations, actions: module.actions, getters: module.getters }
    }
  })
}

describe('store/tasks', () => {
  afterEach(() => { forget(TASKS) })

  it('replaces the task list with a fresh scan', async () => {
    const store = makeStore()

    expect(store.getters.tasks).to.deep.equal([])

    const newTasks = await store.dispatch('updater')

    expect(newTasks).to.deep.equal(scanned)
    expect(store.getters.tasks).to.deep.equal(scanned)
  })

  it('keeps the timestamps of the previous scan', async () => {
    const store = makeStore()

    store.commit('setNewTasks', [scanned[0]])
    const first = store.state.tasks.taskTimestamp
    expect(first).to.be.a('number')

    store.commit('setNewTasks', [scanned[1]])

    expect(store.state.tasks.prevTaskTimestamp).to.equal(first)
    expect(store.state.tasks.taskTimestamp).to.be.at.least(first)
  })

  it('forgets the previous tasks', () => {
    const store = makeStore()

    store.commit('setNewTasks', [scanned[0]])
    expect(store.state.tasks.tasks).to.deep.equal([scanned[0]])

    store.commit('setNewTasks', [scanned[1]])
    expect(store.state.tasks.prevTasks).to.deep.equal([])
  })
})

describe('store/tasks: failing scanner', () => {
  afterEach(() => { forget(TASKS) })

  const makeFailingStore = (error) => {
    const tasksModule = loadWithStubs(TASKS, {
      [GRABBER]: { getAll: () => Promise.reject(error) }
    }, [TASKS])

    const module = tasksModule.default || tasksModule
    const state = JSON.parse(JSON.stringify(
      typeof module.state === 'function' ? module.state() : module.state
    ))

    return new Vuex.Store({
      modules: {
        tasks: { state, mutations: module.mutations, actions: module.actions, getters: module.getters }
      }
    })
  }

  it('does not reject when the scanner fails', async () => {
    const store = makeFailingStore(new Error('ps: unrecognized option'))

    const errors = []
    const originalError = console.error
    console.error = (...args) => errors.push(args)
    try {
      const tasks = await store.dispatch('updater')
      expect(tasks).to.deep.equal([])
    } finally {
      console.error = originalError
    }

    // the app keeps running with the previous (empty) task list
    expect(store.getters.tasks).to.deep.equal([])
    expect(errors).to.have.length(1)
  })

  it('keeps the previous task list untouched', async () => {
    const store = makeFailingStore(new Error('boom'))
    store.commit('setNewTasks', scanned)

    console.error = () => {}
    await store.dispatch('updater')
    console.error = console.error

    expect(store.getters.tasks).to.deep.equal(scanned)
  })
})
