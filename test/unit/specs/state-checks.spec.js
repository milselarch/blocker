import TaskRule from '@/components/rules/TaskRule.js'
import TimeRule from '@/components/rules/TimeRule.js'
import PomodoroRule from '@/components/rules/PomodoroRule.js'
import { makeStore } from '../helpers/store'

const taskRule = (overrides = {}) => new TaskRule({
  platform: 'linux',
  ID: 'task-1',
  saved: true,
  name: 'Visual Studio Code',
  nameType: 'text',
  programName: 'code',
  programType: 'text',
  blockDuration: 300,
  ...overrides
}).jsonify()

const task = (overrides = {}) => ({
  name: 'Visual Studio Code',
  program: 'code',
  platform: 'linux',
  pid: 1001,
  CPU: 10,
  ...overrides
})

const secondsOfDay = (date) => {
  const midnight = new Date(date)
  midnight.setHours(0, 0, 0, 0)
  return (date - midnight) / 1000
}

const timeRule = (startTime, endTime, overrides = {}) => new TimeRule({
  platform: 'linux',
  ID: 'time-1',
  saved: true,
  blockDuration: 120,
  startTime,
  endTime,
  ...overrides
}).jsonify()

const windowAroundNow = () => {
  const now = secondsOfDay(new Date())
  if (now < 12 * 3600) {
    return [now + 3600, now + 7200]
  }
  return [now - 7200, now - 3600]
}

const pomodoroRule = (overrides = {}) => new PomodoroRule({
  platform: 'linux',
  ID: 'pomo-1',
  saved: true,
  blockDuration: 300,
  duration: 25,
  shortBreak: 5,
  longBreak: 15,
  ...overrides
}).jsonify()

describe('store/state: block checks', () => {
  describe('checkBlockedTasks', () => {
    it('reports the tasks matched by a saved rule', async () => {
      const store = makeStore({ rules: [taskRule()] })
      store.commit('setNewTasks', [task(), task({ pid: 1002 })])
      store.commit('updateLastTime', new Date())

      const [maxWait, blockedTasks] = await store.dispatch('checkBlockedTasks', false)

      expect(maxWait).to.equal(300)
      expect(blockedTasks.map(entry => entry.pid)).to.deep.equal([1001, 1002])
    })

    it('ignores rules that were never saved', async () => {
      const store = makeStore({ rules: [taskRule({ saved: false })] })
      store.commit('setNewTasks', [task()])
      store.commit('updateLastTime', new Date())

      const [maxWait, blockedTasks] = await store.dispatch('checkBlockedTasks', false)

      expect(maxWait).to.equal(1)
      expect(blockedTasks).to.deep.equal([])
    })

    it('ignores tasks that do not match', async () => {
      const store = makeStore({ rules: [taskRule()] })
      store.commit('setNewTasks', [task({ name: 'Spotify', program: 'spotify' })])
      store.commit('updateLastTime', new Date())

      const [, blockedTasks] = await store.dispatch('checkBlockedTasks', false)
      expect(blockedTasks).to.deep.equal([])
    })

    it('lists a task once even when two rules match it', async () => {
      const store = makeStore({
        rules: [taskRule(), taskRule({ ID: 'task-2' })]
      })
      store.commit('setNewTasks', [task()])
      store.commit('updateLastTime', new Date())

      const [, blockedTasks] = await store.dispatch('checkBlockedTasks', false)
      expect(blockedTasks).to.have.length(1)
    })

    it('lets a task run while allowance is left, spending it', async () => {
      const store = makeStore({
        rules: [taskRule({ enableAllowance: true, dailyAllowance: 0, maxAllowance: 3600 })],
        blockAllowances: { 'task-1': 600 }
      })
      store.commit('setNewTasks', [task()])
      store.commit('updateLastTime', new Date(Date.now() - 10000))

      const [, blockedTasks] = await store.dispatch('checkBlockedTasks', false)

      expect(blockedTasks).to.deep.equal([])
      expect(store.state.state.blockAllowances['task-1']).to.be.closeTo(590, 1)
    })

    it('blocks again once the allowance is gone', async () => {
      const store = makeStore({
        rules: [taskRule({ enableAllowance: true, dailyAllowance: 0, maxAllowance: 3600 })],
        blockAllowances: { 'task-1': 5 }
      })
      store.commit('setNewTasks', [task()])
      store.commit('updateLastTime', new Date(Date.now() - 30000))

      const [, blockedTasks] = await store.dispatch('checkBlockedTasks', false)

      expect(store.state.state.blockAllowances['task-1']).to.equal(0)
      expect(blockedTasks).to.have.length(1)
    })

    it('does not spend allowance while the machine is idle', async () => {
      const store = makeStore({
        rules: [taskRule({ enableAllowance: true, onlyActiveUsage: true, dailyAllowance: 0, maxAllowance: 3600 })],
        blockAllowances: { 'task-1': 600 },
        lastUsage: Date.now() - 60000
      })
      store.commit('setNewTasks', [task()])
      store.commit('updateLastTime', new Date(Date.now() - 10000))

      await store.dispatch('checkBlockedTasks', false)

      expect(store.state.state.blockAllowances['task-1']).to.equal(600)
    })

    it('accrues allowance while an allowed rule is not blocking', async () => {
      const store = makeStore({
        rules: [taskRule({ enableAllowance: true, dailyAllowance: 86400, maxAllowance: 86400 })],
        blockAllowances: { 'task-1': 0 }
      })
      store.commit('setNewTasks', [])
      store.commit('updateLastTime', new Date(Date.now() - 3600 * 1000))

      await store.dispatch('checkBlockedTasks', true)

      expect(store.state.state.blockAllowances['task-1']).to.be.closeTo(3600, 30)
    })
  })

  describe('checkTimeBlocked', () => {
    it('blocks inside the window and reports the wait time', async () => {
      const store = makeStore({
        rules: [timeRule(0, 86399)],
        firstOpened: Date.now() - 100000
      })

      const [blocked, maxWait, rules] = await store.dispatch('checkTimeBlocked')

      expect(blocked).to.equal(true)
      expect(maxWait).to.equal(120)
      expect(rules).to.have.length(1)
    })

    it('does not block outside the window', async () => {
      const [start, end] = windowAroundNow()
      const store = makeStore({
        rules: [timeRule(start, end)],
        firstOpened: Date.now() - 100000
      })

      const [blocked] = await store.dispatch('checkTimeBlocked')
      expect(blocked).to.equal(false)
    })

    it('blocks during the initial wait period', async () => {
      const [start, end] = windowAroundNow()
      const store = makeStore({
        rules: [timeRule(start, end, { startWait: 3600 })],
        firstOpened: Date.now() - 60000
      })

      const [blocked] = await store.dispatch('checkTimeBlocked')
      expect(blocked).to.equal(true)
    })

    it('ignores unsaved rules', async () => {
      const store = makeStore({
        rules: [timeRule(0, 86399, { saved: false })],
        firstOpened: Date.now() - 100000
      })

      const [blocked, , rules] = await store.dispatch('checkTimeBlocked')
      expect(blocked).to.equal(false)
      expect(rules).to.deep.equal([])
    })
  })

  describe('checkPomodoroBlocked', () => {
    const pomodoroAt = (offsetMillis, overrides = {}) => makeStore({
      rules: [pomodoroRule(overrides)],
      pomodoroStart: Date.now() - offsetMillis,
      pomodoroNo: 0
    })

    it('asks for a new pomodoro during the ongoing phase', async () => {
      const store = pomodoroAt(60000)
      const [prompt, breaking, maxWait, rules] = await store.dispatch('checkPomodoroBlocked')

      expect(prompt).to.equal(false)
      expect(breaking).to.equal(false)
      expect(maxWait).to.equal(1)
      expect(rules).to.deep.equal([])
    })

    it('blocks during the break', async () => {
      const store = pomodoroAt(26 * 60000)
      const [prompt, breaking, maxWait, rules] = await store.dispatch('checkPomodoroBlocked')

      expect(breaking).to.equal(true)
      expect(prompt).to.equal(false)
      expect(maxWait).to.equal(300)
      expect(rules).to.have.length(1)
    })

    it('prompts once the break is over', async () => {
      const store = pomodoroAt(31 * 60000)
      const [prompt, breaking, maxWait, rules] = await store.dispatch('checkPomodoroBlocked')

      expect(prompt).to.equal(true)
      expect(breaking).to.equal(false)
      expect(maxWait).to.equal(300)
      expect(rules).to.have.length(1)
    })

    it('uses the long break for the fourth pomodoro', async () => {
      const store = makeStore({
        rules: [pomodoroRule()],
        pomodoroStart: Date.now() - 28 * 60000,
        pomodoroNo: 3
      })

      // 25m work + 5m break would be over already, the 15m long break is not
      const [, breaking] = await store.dispatch('checkPomodoroBlocked')
      expect(breaking).to.equal(true)
    })

    it('skips opt-in pomodoros until they are opted in', async () => {
      const withoutOptIn = pomodoroAt(26 * 60000, { optIn: true })
      let [, breaking] = await withoutOptIn.dispatch('checkPomodoroBlocked')
      expect(breaking).to.equal(false)

      const withOptIn = pomodoroAt(26 * 60000, { optIn: true })
      withOptIn.commit('addOptInPomodoro', new PomodoroRule({ platform: 'linux', ID: 'pomo-1' }))
      ;[, breaking] = await withOptIn.dispatch('checkPomodoroBlocked')
      expect(breaking).to.equal(true)
    })
  })

  describe('onStart', () => {
    it('records the first open and migrates old state once', async () => {
      const store = makeStore({ version7: false, rules: [taskRule()] })

      await store.dispatch('onStart')

      expect(store.state.state.firstOpened).to.be.a('number')
      expect(store.state.state.version7).to.equal(true)
      expect(store.state.state.rules).to.deep.equal([])

      store.commit('setNewRule', new TaskRule({ platform: 'linux', ID: 'kept' }))
      await store.dispatch('onStart')
      expect(store.state.state.rules).to.have.length(1)
    })

    it('measures the seconds since the app was first opened', async () => {
      const store = makeStore({ firstOpened: Date.now() - 90000 })

      const seconds = await store.dispatch('timeSinceStart')
      expect(seconds).to.be.closeTo(90, 5)
    })
  })
})
