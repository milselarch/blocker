import TaskRule from '@/components/rules/TaskRule.js'
import PomodoroRule from '@/components/rules/PomodoroRule.js'
import { makeStore } from '../helpers/store'

const taskRule = (overrides = {}) => new TaskRule({
  name: 'Visual Studio Code',
  nameType: 'text',
  programName: 'code',
  programType: 'text',
  platform: 'linux',
  ID: 'task-1',
  saved: true,
  ...overrides
})

const pomodoroRule = (overrides = {}) => new PomodoroRule({
  platform: 'linux',
  ID: 'pomo-1',
  saved: true,
  ...overrides
})

describe('store/state: rules', () => {
  it('adds new rules to the front of the list', () => {
    const store = makeStore()
    store.commit('setNewRule', taskRule({ ID: 'first' }))
    store.commit('setNewRule', taskRule({ ID: 'second' }))

    expect(store.state.state.rules.map(rule => rule.ID)).to.deep.equal(['second', 'first'])
    // rules are stored as plain json, not as class instances
    expect(store.state.state.rules[0].ruleType).to.equal('TASK')
  })

  it('updates a saved rule in place', () => {
    const store = makeStore()
    const rule = taskRule()
    store.commit('setNewRule', rule)

    rule.setBlockDuration(600)
    store.commit('saveRule', rule)

    expect(store.state.state.rules).to.have.length(1)
    expect(store.state.state.rules[0].blockDuration).to.equal(600)
    expect(rule.saved).to.equal(true)
  })

  it('appends rules that are no longer in the list', () => {
    const store = makeStore()
    store.commit('saveRule', taskRule({ ID: 'orphan' }))

    expect(store.state.state.rules.map(rule => rule.ID)).to.deep.equal(['orphan'])
  })

  it('removes a rule by identity and by id', () => {
    const store = makeStore()
    store.commit('setNewRule', taskRule({ ID: 'a' }))
    store.commit('setNewRule', taskRule({ ID: 'b' }))

    store.commit('removeRule', taskRule({ ID: 'a' }))
    expect(store.state.state.rules.map(rule => rule.ID)).to.deep.equal(['b'])

    store.commit('removeRuleByID', 'b')
    expect(store.state.state.rules).to.deep.equal([])
  })

  it('only clears the opt-in flag of the removed rule', () => {
    const store = makeStore()
    store.commit('setNewRule', pomodoroRule({ ID: 'kept' }))
    store.commit('setNewRule', pomodoroRule({ ID: 'removed' }))
    store.commit('addOptInPomodoro', pomodoroRule({ ID: 'kept' }))
    store.commit('addOptInPomodoro', pomodoroRule({ ID: 'removed' }))

    store.commit('removeRule', pomodoroRule({ ID: 'removed' }))

    expect(store.state.state.optInPomodoros).to.deep.equal({ kept: true })
  })

  it('empties the rules together with the derived state', () => {
    const store = makeStore({
      blockAllowances: { 'task-1': 60 },
      unlockWaits: { 'task-1': 5 },
      unlockWaitTimes: { 'task-1': 1 },
      optInPomodoros: { 'pomo-1': true },
      lastUsage: 1234
    })
    store.commit('setNewRule', taskRule())

    store.commit('emptyRules')

    expect(store.state.state.rules).to.deep.equal([])
    expect(store.state.state.blockAllowances).to.deep.equal({})
    expect(store.state.state.unlockWaits).to.deep.equal({})
    expect(store.state.state.unlockWaitTimes).to.deep.equal({})
    expect(store.state.state.optInPomodoros).to.deep.equal({})
    expect(store.state.state.lastUsage).to.equal(false)
  })

  it('exposes the rules as rehydrated instances through the getter', () => {
    const store = makeStore()
    store.commit('setNewRule', taskRule())

    const rules = store.getters.rules
    expect(rules[0]).to.be.instanceOf(TaskRule)
    expect(rules[0].getID()).to.equal('task-1')
  })

  it('looks rules up by id', async () => {
    const store = makeStore()
    store.commit('setNewRule', taskRule())

    const rule = await store.dispatch('getRuleByID', 'task-1')
    expect(rule).to.be.instanceOf(TaskRule)
    expect(rule.name).to.equal('Visual Studio Code')

    expect(await store.dispatch('safeGetRuleByID', 'missing')).to.equal(null)
    const jsonRule = await store.dispatch('getJsonRuleByID', 'task-1')
    expect(jsonRule.ID).to.equal('task-1')
    expect(jsonRule).to.not.be.instanceOf(TaskRule)
  })

  it('records opt-in pomodoros once per rule', () => {
    const store = makeStore()
    store.commit('addOptInPomodoro', pomodoroRule({ ID: 'pomo-1' }))
    store.commit('addOptInPomodoro', pomodoroRule({ ID: 'pomo-1' }))

    expect(store.state.state.optInPomodoros).to.deep.equal({ 'pomo-1': true })
    expect(store.getters.hasOptinPomodoros).to.equal(true)

    store.commit('removeOptinPomodoros')
    expect(store.state.state.optInPomodoros).to.deep.equal({})
    expect(store.getters.hasOptinPomodoros).to.equal(false)
  })

  it('rejects non pomodoro rules for the opt-in list', () => {
    const store = makeStore()
    expect(() => store.commit('addOptInPomodoro', taskRule())).to.throw()
  })
})
