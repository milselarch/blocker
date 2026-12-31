import TaskRule from '@/components/rules/TaskRule.js'
import { makeStore } from '../helpers/store'
import { freezeClock } from '../helpers/clock'

const taskRule = (overrides = {}) => new TaskRule({
  platform: 'linux',
  ID: 'task-1',
  saved: true,
  lockTime: 300,
  locked: true,
  ...overrides
})

describe('store/state: unlock waits', () => {
  let clock

  beforeEach(() => { clock = freezeClock(1000) })
  afterEach(() => { clock.restore() })

  it('accumulates the time spent waiting to unlock', async () => {
    const store = makeStore()
    store.commit('setNewRule', taskRule())

    store.commit('unlock', taskRule())
    expect(store.state.state.unlockWaits['task-1']).to.equal(0)

    clock.advance(30)
    store.commit('unlock', taskRule())
    expect(store.state.state.unlockWaits['task-1']).to.equal(30)

    clock.advance(15)
    store.commit('unlock', taskRule())
    expect(store.state.state.unlockWaits['task-1']).to.equal(45)

    expect(store.getters.getUnlockWait('task-1')).to.equal(45)
    expect(store.getters.getUnlockWait('nope')).to.equal(0)
  })

  it('unlocks a rule once the wait time has been served', async () => {
    const store = makeStore()
    store.commit('setNewRule', taskRule({ locked: true }))

    await store.dispatch('unlockRule', taskRule())
    expect(store.state.state.rules[0].locked).to.equal(true)

    clock.advance(120)
    let [, , rules] = await store.dispatch('updateUnlocks')
    expect(rules).to.deep.equal([])
    expect(store.state.state.rules[0].locked).to.equal(true)

    clock.advance(200)
    const [indexes, ids, unlockedRules] = await store.dispatch('updateUnlocks')
    expect(indexes).to.deep.equal([0])
    expect(ids).to.deep.equal(['task-1'])
    expect(unlockedRules).to.have.length(1)
    expect(store.state.state.rules[0].locked).to.equal(false)
    expect(store.state.state.unlockWaits).to.deep.equal({})
    expect(store.state.state.unlockWaitTimes).to.deep.equal({})
  })

  it('drops waits whose rule was deleted instead of throwing', async () => {
    const store = makeStore({ unlockWaits: { gone: 100 }, unlockWaitTimes: { gone: 1000 } })

    const result = await store.dispatch('updateUnlocks')

    expect(result).to.deep.equal([[], [], []])
    expect(store.state.state.unlockWaits).to.deep.equal({})
  })

  it('removes waits by rule and by id', () => {
    const store = makeStore({ unlockWaits: { 'task-1': 10 }, unlockWaitTimes: { 'task-1': 1000 } })

    store.commit('removeUnlock', taskRule())
    expect(store.state.state.unlockWaits).to.deep.equal({})

    store.commit('unlock', taskRule())
    store.commit('removeUnlockByID', 'task-1')
    expect(store.state.state.unlockWaits).to.deep.equal({})
    expect(store.state.state.unlockWaitTimes).to.deep.equal({})
  })

  it('relocks a rule by dropping its wait', async () => {
    const store = makeStore()
    store.commit('unlock', taskRule())

    await store.dispatch('relockRule', taskRule())

    expect(store.state.state.unlockWaits).to.deep.equal({})
  })

  it('forgets every wait on start', async () => {
    const store = makeStore({ unlockWaits: { 'task-1': 10 }, unlockWaitTimes: { 'task-1': 1000 } })

    await store.dispatch('onStart')

    expect(store.state.state.unlockWaits).to.deep.equal({})
    expect(store.state.state.unlockWaitTimes).to.deep.equal({})
  })
})
