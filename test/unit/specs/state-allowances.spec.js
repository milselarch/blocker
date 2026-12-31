import TaskRule from '@/components/rules/TaskRule.js'
import TimeRule from '@/components/rules/TimeRule.js'
import { makeStore } from '../helpers/store'

const taskRule = (overrides = {}) => new TaskRule({
  platform: 'linux',
  ID: 'task-1',
  saved: true,
  enableAllowance: true,
  dailyAllowance: 1800,
  maxAllowance: 3600,
  ...overrides
})

describe('store/state: allowances', () => {
  it('adds absolute amounts when adjustment is disabled', () => {
    const store = makeStore({ blockAllowances: { 'task-1': 100 } })

    store.commit('addAllowance', {
      rule: taskRule(), timePassed: 50, adjust: false
    })

    expect(store.state.state.blockAllowances['task-1']).to.equal(150)
  })

  it('accrues proportionally to the daily allowance', () => {
    const store = makeStore({ blockAllowances: { 'task-1': 0 } })

    // 1800 seconds per day => 900 seconds for half a day
    store.commit('addAllowance', {
      rule: taskRule(), timePassed: 12 * 3600, adjust: true
    })

    expect(store.state.state.blockAllowances['task-1']).to.be.closeTo(900, 0.001)
  })

  it('never accrues past the maximum allowance', () => {
    const store = makeStore({ blockAllowances: { 'task-1': 3590 } })

    store.commit('addAllowance', {
      rule: taskRule({ maxAllowance: 3600 }), timePassed: 600, adjust: false
    })

    expect(store.state.state.blockAllowances['task-1']).to.equal(3600)
  })

  it('always needs the rule instance to clamp at maxAllowance', () => {
    const store = makeStore({ blockAllowances: { 7: 10 } })

    // the numeric branch exists but still reads rule.maxAllowance, so it can
    // never complete - the port should either drop it or make it work
    expect(() => store.commit('addAllowance', {
      rule: 7, timePassed: 5, adjust: false
    })).to.throw()
  })

  it('subtracts used allowance and clamps at zero', () => {
    const store = makeStore({ blockAllowances: { 'task-1': 30 } })
    const rule = taskRule()

    store.commit('subtractAllowance', { rule, timePassed: 10 })
    expect(store.state.state.blockAllowances['task-1']).to.equal(20)

    store.commit('subtractAllowance', { rule, timePassed: 100 })
    expect(store.state.state.blockAllowances['task-1']).to.equal(0)
  })

  it('starts a missing allowance at zero before subtracting', () => {
    const store = makeStore()

    store.commit('subtractAllowance', { rule: taskRule(), timePassed: 5 })

    expect(store.state.state.blockAllowances['task-1']).to.equal(0)
  })

  it('rejects rules that are not task rules', () => {
    const store = makeStore({ blockAllowances: { 'time-1': 0 } })
    const timeRule = new TimeRule({ platform: 'linux', ID: 'time-1' })

    expect(() => store.commit('addAllowance', {
      rule: timeRule, timePassed: 10, adjust: false
    })).to.throw()
    expect(() => store.commit('subtractAllowance', {
      rule: timeRule, timePassed: 10
    })).to.throw()
  })

  it('requires an existing allowance entry to add to', () => {
    const store = makeStore()

    expect(() => store.commit('addAllowance', {
      rule: taskRule(), timePassed: 10, adjust: false
    })).to.throw()
  })

  it('drops allowances of rules that no longer exist', () => {
    const store = makeStore({
      blockAllowances: { 'task-1': 10, orphan: 20 },
      rules: [taskRule().jsonify()]
    })

    store.commit('clearUnusedAllowances')

    expect(store.state.state.blockAllowances).to.deep.equal({ 'task-1': 10 })
  })

  it('resets an allowance to the smaller of daily and max', () => {
    const store = makeStore({ blockAllowances: { 'task-1': 0 } })

    store.commit('resetAllowance', taskRule({ dailyAllowance: 5000, maxAllowance: 3600 }))
    expect(store.state.state.blockAllowances['task-1']).to.equal(3600)

    store.commit('resetAllowance', taskRule({ dailyAllowance: 600, maxAllowance: 3600 }))
    expect(store.state.state.blockAllowances['task-1']).to.equal(600)
  })

  it('exposes allowance lookups through getters', () => {
    const store = makeStore({ blockAllowances: { 'task-1': 42 } })

    expect(store.getters.getAllowanceLeft('task-1')).to.equal(42)
    expect(store.getters.getAllowanceLeft('nope')).to.equal(0)
    expect(store.getters.blockAllowances).to.deep.equal({ 'task-1': 42 })
  })
})
