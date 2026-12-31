import Misc from '@/misc.js'
import { makeStore } from '../helpers/store'

describe('store/state: settings', () => {
  it('stores the password as a hash', () => {
    const store = makeStore()

    expect(store.getters.hasPassword).to.equal(false)

    store.commit('setPassword', 'let me in')
    expect(store.state.state.passhash).to.equal(Misc.makeHash('let me in'))
    expect(store.getters.hasPassword).to.equal(true)
    expect(store.getters.isValidPassword('let me in')).to.equal(true)
    expect(store.getters.isValidPassword('nope')).to.equal(false)

    store.commit('unsetPassword')
    expect(store.state.state.passhash).to.equal(false)
    expect(store.getters.hasPassword).to.equal(false)
  })

  it('exposes the password actions', async () => {
    const store = makeStore()

    await store.dispatch('setPassword', 'secret')
    expect(store.getters.isValidPassword('secret')).to.equal(true)

    await store.dispatch('unsetPassword')
    expect(store.getters.hasPassword).to.equal(false)
  })

  it('persists the multi monitor and audio settings', () => {
    const store = makeStore()

    store.commit('setMultipleMonitorKill', true)
    expect(store.getters.killMultiMonitor).to.equal(true)

    store.commit('setAudioLevel', 12)
    expect(store.getters.audioLevel).to.equal(12)
  })

  it('tracks the last time the app was updated and used', () => {
    const store = makeStore()
    const date = new Date(2021, 4, 11, 12, 0, 0)

    store.commit('updateLastTime', date)
    expect(store.state.state.lastTimeUpdated).to.equal(date.getTime())

    store.commit('updateLastTime', true)
    expect(store.state.state.lastTimeUpdated).to.be.closeTo(Date.now(), 2000)

    store.commit('updateLastUsage')
    expect(store.state.state.lastUsage).to.be.closeTo(Date.now(), 2000)

    store.commit('updateLastTime', date)
    store.commit('updateLastUsage', false)
    expect(store.getters.getTimeSinceLastUpdate).to.be.a('number')
  })

  it('resets the update timestamp for a new day on first open', () => {
    const store = makeStore({ firstOpened: null })
    const yesterday = Date.now() - 36 * 3600 * 1000

    store.commit('updateFirstOpened')
    const opened = store.state.state.firstOpened
    expect(opened).to.be.a('number')

    store.commit('updateFirstOpened')
    expect(store.state.state.firstOpened).to.equal(opened)

    store.state.state.firstOpened = yesterday
    store.commit('updateFirstOpened')
    expect(store.state.state.firstOpened).to.be.above(yesterday)
  })
})
