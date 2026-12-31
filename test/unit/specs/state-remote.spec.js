import RemoteRule from '@/components/rules/RemoteRule.js'
import TaskRule from '@/components/rules/TaskRule.js'
import { makeStore } from '../helpers/store'

const remoteRule = (overrides = {}) => new RemoteRule({
  platform: 'linux',
  ID: 'remote-1',
  saved: true,
  secret: 'abcd1234',
  ...overrides
})

const secondsNow = () => Math.round(Date.now() / 1000)

describe('store/state: remote allowances', () => {
  it('adds the scanned allowance and remembers the timestamp', async () => {
    const store = makeStore({ blockAllowances: { 'remote-1': 0 } })
    const stamp = secondsNow()

    const [valid, reason] = await store.dispatch('addRemoteAllowance', {
      amount: 300, timestamp: stamp, rule: remoteRule()
    })

    expect(valid).to.equal(true)
    expect(reason).to.equal(`added 5m at ${stamp}`)
    expect(store.state.state.blockAllowances['remote-1']).to.equal(300)
    expect(store.state.state.qrcodeTimestamps['remote-1']).to.equal(stamp)
    expect(store.getters.getQrcodeTimestamp('remote-1')).to.equal(stamp)
  })

  it('defaults the stored timestamp to -1', () => {
    const store = makeStore()
    expect(store.getters.getQrcodeTimestamp('unknown')).to.equal(-1)
  })

  it('rejects replays and older timestamps', async () => {
    const store = makeStore({ blockAllowances: { 'remote-1': 0 } })
    const stamp = secondsNow()

    await store.dispatch('addRemoteAllowance', { amount: 60, timestamp: stamp, rule: remoteRule() })
    const [valid, reason] = await store.dispatch('addRemoteAllowance', {
      amount: 60, timestamp: stamp, rule: remoteRule()
    })

    expect(valid).to.equal(false)
    expect(reason).to.equal('Timestamp replay error')
    expect(store.state.state.blockAllowances['remote-1']).to.equal(60)
  })

  it('rejects timestamps outside the five minute window', async () => {
    const store = makeStore({ blockAllowances: { 'remote-1': 0 } })
    const now = secondsNow()

    const [oldValid, oldReason] = await store.dispatch('addRemoteAllowance', {
      amount: 60, timestamp: now - 600, rule: remoteRule()
    })
    expect(oldValid).to.equal(false)
    expect(oldReason).to.equal('Timestamp too old')

    const [newValid, newReason] = await store.dispatch('addRemoteAllowance', {
      amount: 60, timestamp: now + 600, rule: remoteRule()
    })
    expect(newValid).to.equal(false)
    expect(newReason).to.equal('Timestamp too new')

    expect(store.state.state.blockAllowances['remote-1']).to.equal(0)
  })

  it('rejects malformed payloads', async () => {
    const store = makeStore({ blockAllowances: { 'remote-1': 0 } })

    const [amountValid, amountReason] = await store.dispatch('addRemoteAllowance', {
      amount: 'lots', timestamp: secondsNow(), rule: remoteRule()
    })
    expect(amountValid).to.equal(false)
    expect(amountReason).to.equal('QR code malformed')

    const [stampValid, stampReason] = await store.dispatch('addRemoteAllowance', {
      amount: 60, timestamp: 'now', rule: remoteRule()
    })
    expect(stampValid).to.equal(false)
    expect(stampReason).to.equal('QR code malformed')
  })

  it('only accepts remote rules', async () => {
    const store = makeStore({ blockAllowances: { 'task-1': 0 } })
    const taskRule = new TaskRule({ platform: 'linux', ID: 'task-1' })

    let error = null
    try {
      await store.dispatch('addRemoteAllowance', {
        amount: 60, timestamp: secondsNow(), rule: taskRule
      })
    } catch (err) {
      error = err
    }

    expect(error).to.be.an('error')
  })

  it('keeps the stored timestamps monotonic', () => {
    const store = makeStore()

    store.commit('setRemoteTimestamp', { ruleID: 'remote-1', timestamp: 2000 })
    expect(() => store.commit('setRemoteTimestamp', {
      ruleID: 'remote-1', timestamp: 1000
    })).to.throw()

    expect(store.state.state.qrcodeTimestamps['remote-1']).to.equal(2000)
  })
})
