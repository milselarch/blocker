/**
 * Rules, allowances, unlock waits, pomodoro bookkeeping and the settings that
 * belong to them. Everything here is plain data so it can be persisted as json
 * (see ../persist.ts) and rebuilt by the rule classes.
 */
import RuleMaker from '@/components/rules/RuleMaker'
import PomodoroRule from '@/components/rules/PomodoroRule'
import RemoteRule from '@/components/rules/RemoteRule'
import TaskRule from '@/components/rules/TaskRule'
import TimeRule from '@/components/rules/TimeRule'
import type BaseRule from '@/components/rules/BaseRule'
import type { Task } from '@/components/tasky'
import assert from '@/assert'
import Misc from '@/misc'

/** a rule as it is stored in the vuex state */
export type RuleJson = { ruleType: string, ID: string, [key: string]: any }

export interface RuleState {
  lastTimeUpdated: number
  blockAllowances: Record<string, number>
  qrcodeTimestamps: Record<string, number>
  optInPomodoros: Record<string, boolean>
  lastUsage: number | false
  rules: RuleJson[]
  unlockWaitTimes: Record<string, number>
  unlockWaits: Record<string, number>
  firstOpened: number | null
  pomodoroNo: number
  pomodoroStart: number
  pomodoroTitle: string
  version7: boolean
  passhash: string | false
  killMultiMonitor: boolean
  audioLevel: number
}

export interface RootState {
  state: RuleState
  tasks: { tasks: Task[] }
}

type Context = {
  state: RuleState
  commit: (type: string, payload?: any) => void
  dispatch: (type: string, payload?: any) => Promise<any>
  getters: Record<string, any>
}

export const state = (): RuleState => ({
  lastTimeUpdated: -1,
  blockAllowances: {},
  qrcodeTimestamps: {},
  optInPomodoros: {},
  lastUsage: false,

  rules: [],
  unlockWaitTimes: {},
  unlockWaits: {},
  firstOpened: null,
  pomodoroNo: -1,
  pomodoroStart: 0,
  pomodoroTitle: '',
  version7: false,

  passhash: false,
  killMultiMonitor: false,
  audioLevel: 50
})

export const mutations = {
  setMultipleMonitorKill (state: RuleState, kill: boolean): void {
    state.killMultiMonitor = kill
  },

  setPassword (state: RuleState, password: string): void {
    state.passhash = Misc.makeHash(password)
  },

  unsetPassword (state: RuleState): void {
    state.passhash = false
  },

  setAudioLevel (state: RuleState, audioLevel: number): void {
    state.audioLevel = audioLevel
  },

  removeOptinPomodoros (state: RuleState): void {
    for (const ID in state.optInPomodoros) {
      delete state.optInPomodoros[ID]
    }
  },

  updateLastUsage (state: RuleState): void {
    state.lastUsage = Date.now()
  },

  addOptInPomodoro (state: RuleState, rule: PomodoroRule): void {
    assert(rule instanceof PomodoroRule)
    const ID = rule.getID()

    if (!Object.prototype.hasOwnProperty.call(state.optInPomodoros, ID)) {
      state.optInPomodoros[ID] = true
    }
  },

  // mutations must be synchronous
  startPomodoro (state: RuleState, pomodoroTitle: string): void {
    state.pomodoroTitle = pomodoroTitle
    state.pomodoroNo = (state.pomodoroNo + 1) % 4
    state.pomodoroStart = Date.now()
  },

  resetPomodoros (state: RuleState): void {
    state.pomodoroNo = -1
  },

  resetUnlockWaits (state: RuleState): void {
    state.unlockWaitTimes = {}
  },

  updateFirstOpened (state: RuleState): void {
    if (state.firstOpened === null) {
      state.firstOpened = Date.now()
    } else {
      const dateNow = new Date()
      const nowDaySecs = Misc.getDayStartSecs(dateNow)
      const firstOpenDaySecs = Misc.getDayStartSecs(state.firstOpened)
      if (nowDaySecs !== firstOpenDaySecs) {
        state.firstOpened = dateNow.getTime()
      }
    }
  },

  unlock (state: RuleState, targetRule: BaseRule): void {
    const ID = targetRule.ID
    const timeNow = Misc.getTimePassed()

    if (!Object.prototype.hasOwnProperty.call(state.unlockWaits, ID)) {
      state.unlockWaits[ID] = 0
      state.unlockWaitTimes[ID] = timeNow
    } else {
      let timePassed = 0
      if (Object.prototype.hasOwnProperty.call(state.unlockWaitTimes, ID)) {
        timePassed = timeNow - state.unlockWaitTimes[ID]
        if (process.env.NODE_ENV === 'development') {
          timePassed *= 10
        }
      }

      const newUnlockWait = state.unlockWaits[ID] + timePassed
      state.unlockWaitTimes[ID] = timeNow
      state.unlockWaits[ID] = newUnlockWait
    }
  },

  removeUnlock (state: RuleState, targetRule: BaseRule): void {
    const ID = targetRule.ID

    if (Object.prototype.hasOwnProperty.call(state.unlockWaitTimes, ID)) {
      delete state.unlockWaitTimes[ID]
    }
    if (Object.prototype.hasOwnProperty.call(state.unlockWaits, ID)) {
      delete state.unlockWaits[ID]
    }
  },

  removeUnlockByID (state: RuleState, ID: string): void {
    if (Object.prototype.hasOwnProperty.call(state.unlockWaitTimes, ID)) {
      delete state.unlockWaitTimes[ID]
    }
    if (Object.prototype.hasOwnProperty.call(state.unlockWaits, ID)) {
      delete state.unlockWaits[ID]
    }
  },

  removeRule (state: RuleState, targetRule: BaseRule): void {
    Misc.assert(targetRule !== null)
    state.rules = state.rules.filter(rule => rule.ID !== targetRule.ID)

    // only the removed rule loses its opt-in flag; the rules that stay keep it
    if (Object.prototype.hasOwnProperty.call(state.optInPomodoros, targetRule.ID)) {
      delete state.optInPomodoros[targetRule.ID]
    }
  },

  removeRuleByID (state: RuleState, ID: string): void {
    state.rules = state.rules.filter(rule => rule.ID !== ID)
  },

  setNewRule (state: RuleState, rule: BaseRule): void {
    state.rules = [rule.jsonify() as RuleJson].concat(state.rules)
  },

  emptyRules (state: RuleState & { tasks?: Task[], prevTasks?: Task[], taskTimestamp?: number, prevTaskTimestamp?: number }): void {
    state.rules = []
    state.unlockWaits = {}
    state.unlockWaitTimes = {}
    state.optInPomodoros = {}

    const timestamp = Date.now()

    // these belong to the `tasks` module but were written here historically
    state.tasks = []
    state.prevTasks = []
    state.taskTimestamp = timestamp
    state.prevTaskTimestamp = timestamp

    state.blockAllowances = {}
    state.lastUsage = false
  },

  saveRule (state: RuleState, rule: BaseRule): void {
    let ruleExists = false
    for (let k = 0; k < state.rules.length; k++) {
      const jsonRule = state.rules[k]
      if (jsonRule.ID === rule.ID) {
        state.rules[k] = rule.jsonify() as RuleJson
        ruleExists = true
        break
      }
    }

    if (!ruleExists) {
      state.rules = [rule.jsonify() as RuleJson].concat(state.rules)
    }
  },

  updateLastTime (state: RuleState, currentDate: Date | true): void {
    const date = currentDate === true ? new Date() : currentDate
    state.lastTimeUpdated = date.getTime()
  },

  setRemoteTimestamp (state: RuleState, payload: { ruleID: string, timestamp: number }): void {
    const ruleID = payload.ruleID
    const newTimestamp = payload.timestamp
    assert(typeof newTimestamp === 'number')

    let currentTimestamp = -1
    if (Object.prototype.hasOwnProperty.call(state.qrcodeTimestamps, ruleID)) {
      currentTimestamp = state.qrcodeTimestamps[ruleID]
    }

    assert(newTimestamp > currentTimestamp)
    state.qrcodeTimestamps[ruleID] = newTimestamp
  },

  addAllowance (state: RuleState, payload: {
    rule: TaskRule | number
    timePassed: number
    adjust?: boolean
  }): void {
    const rule = payload.rule
    const timePassed = payload.timePassed
    const adjust = payload.adjust
    let ruleID: string

    if (typeof rule === 'number') {
      ruleID = String(rule)
    } else {
      assert(rule instanceof TaskRule)
      ruleID = rule.getID()
    }

    assert(Object.prototype.hasOwnProperty.call(state.blockAllowances, ruleID))

    const allowanceGained = adjust === false
      ? timePassed
      : ((rule as TaskRule).dailyAllowance * timePassed) / (24 * 3600)

    assert(typeof state.blockAllowances[ruleID] === 'number')
    assert(state.blockAllowances[ruleID] !== null)
    assert(!Number.isNaN(state.blockAllowances[ruleID]))

    state.blockAllowances[ruleID] = Math.min(
      state.blockAllowances[ruleID] + allowanceGained,
      (rule as TaskRule).maxAllowance
    )

    assert(typeof state.blockAllowances[ruleID] === 'number')
    assert(!Number.isNaN(state.blockAllowances[ruleID]))
  },

  subtractAllowance (state: RuleState, payload: { rule: TaskRule, timePassed: number }): void {
    const rule = payload.rule
    const timePassed = payload.timePassed
    assert(rule instanceof TaskRule)
    assert(typeof timePassed === 'number')
    const ruleID = rule.getID()

    if (!Object.prototype.hasOwnProperty.call(state.blockAllowances, ruleID)) {
      state.blockAllowances[ruleID] = 0
    }

    assert(typeof state.blockAllowances[ruleID] === 'number')
    assert(!Number.isNaN(state.blockAllowances[ruleID]))

    state.blockAllowances[ruleID] = Math.max(
      state.blockAllowances[ruleID] - timePassed, 0
    )

    assert(!Number.isNaN(state.blockAllowances[ruleID]))
  },

  clearUnusedAllowances (state: RuleState): void {
    const blockAllowances = state.blockAllowances
    const ruleIds = state.rules.map(jsonRule => jsonRule.ID)

    for (const ruleID in blockAllowances) {
      if (ruleIds.indexOf(ruleID) === -1) {
        delete blockAllowances[ruleID]
      }
    }
  },

  resetAllowance (state: RuleState, rule: TaskRule): void {
    const ruleID = rule.getID()
    state.blockAllowances[ruleID] = Math.min(rule.dailyAllowance, rule.maxAllowance)
  }
}

export const actions = {
  async timeSinceStart (context: Context): Promise<number> {
    let firstOpened = context.state.firstOpened
    if (firstOpened === null) {
      firstOpened = 0
    }

    return (Date.now() - firstOpened) / 1000
  },

  async relockRule (context: Context, rule: BaseRule): Promise<void> {
    context.commit('removeUnlock', rule)
  },

  async unlockRule (context: Context, rule: BaseRule): Promise<void> {
    context.commit('unlock', rule)
  },

  async onStart (context: Context): Promise<void> {
    context.commit('resetUnlockWaits')
    context.commit('updateFirstOpened')
    if (context.state.version7 === false) {
      context.commit('emptyRules')
      context.state.version7 = true
    }
  },

  async updateUnlocks (context: Context): Promise<[number[], string[], BaseRule[]]> {
    const unlockIndexes: number[] = []
    const unlockRules: BaseRule[] = []
    const unlockIds: string[] = []

    const state = context.state
    const unlockWaits = state.unlockWaits
    const rules = state.rules

    for (const unlockRuleID in unlockWaits) {
      let unlockRule: BaseRule | null = null
      let unlockRuleIndex: number | null = null
      for (let k = 0; k < rules.length; k++) {
        if (rules[k].ID === unlockRuleID) {
          unlockRule = RuleMaker(rules[k])
          unlockRuleIndex = k
          break
        }
      }

      if (unlockRule === null) {
        // the rule was deleted while we were waiting to unlock it
        context.commit('removeUnlockByID', unlockRuleID)
        continue
      }

      context.commit('unlock', unlockRule)
      const wait = state.unlockWaits[unlockRuleID]
      if (wait >= unlockRule.lockTime) {
        unlockRule.unlock()
        context.commit('saveRule', unlockRule)
        context.commit('removeUnlock', unlockRule)
        unlockIndexes.push(unlockRuleIndex as number)
        unlockRules.push(unlockRule)
        unlockIds.push(unlockRuleID)
      }
    }

    return [unlockIndexes, unlockIds, unlockRules]
  },

  async deleteRule (context: Context, rule: BaseRule): Promise<void> {
    context.commit('removeRule', rule)
  },

  async reset (context: Context): Promise<boolean> {
    context.commit('emptyRules')
    return true
  },

  async safeGetRuleByID (context: Context, ID: string): Promise<BaseRule | null> {
    const jsonRule = context.state.rules.filter(rule => rule.ID === ID)[0]
    if (jsonRule === undefined) { return null }
    return RuleMaker(jsonRule)
  },

  async getRuleByID (context: Context, ID: string): Promise<BaseRule> {
    const jsonRule = context.state.rules.filter(rule => rule.ID === ID)[0]
    return RuleMaker(jsonRule)
  },

  async getJsonRuleByID (context: Context, ID: string): Promise<RuleJson> {
    return context.state.rules.filter(rule => rule.ID === ID)[0]
  },

  async addNewRule (context: Context, newRule: BaseRule): Promise<boolean> {
    context.commit('setNewRule', newRule)
    return true
  },

  async saveRule (context: Context, rule: BaseRule): Promise<boolean> {
    context.commit('saveRule', rule)
    return true
  },

  async startPomodoro (context: Context, pomodoroTitle: string): Promise<void> {
    context.commit('startPomodoro', pomodoroTitle)
  },

  async checkPomodoroBlocked (context: Context): Promise<[boolean, boolean, number, PomodoroRule[]]> {
    const state = context.state
    const dateNow = new Date()
    const blockingRules: PomodoroRule[] = []

    let activateBreak = false
    let activatePrompt = true
    let maxWait = 1

    state.rules.map(jsonRule => {
      const rule = RuleMaker(jsonRule)
      if (!(rule instanceof PomodoroRule)) { return false }
      if (!rule.saved) { return false }

      const ruleID = rule.getID()
      if (rule.optIn) {
        if (!Object.prototype.hasOwnProperty.call(state.optInPomodoros, ruleID)) {
          return false
        }
      }

      const pomodoroState = rule.test({
        start: state.pomodoroStart,
        pomodoroNo: state.pomodoroNo,
        timeNow: dateNow
      })

      if (pomodoroState === 'break' || pomodoroState === 'prompt') {
        maxWait = Math.max(maxWait, rule.blockDuration)
        blockingRules.push(rule)
      }

      if (pomodoroState === 'break') {
        activateBreak = true
      }
      if (pomodoroState !== 'prompt') {
        activatePrompt = false
      }
    })

    /*
    activatePrompt: whether or not to show pomodoro prompt
    activateBreak: whether or not pomodoro break is in effect
    */
    return [activatePrompt, activateBreak, maxWait, blockingRules]
  },

  async checkTimeBlocked (context: Context): Promise<[boolean, number, TimeRule[]]> {
    const timeSinceStart = await context.dispatch('timeSinceStart')
    const state = context.state
    const blockingRules: TimeRule[] = []
    let blocked = false
    let maxWait = 1

    state.rules.map(jsonRule => {
      const rule = RuleMaker(jsonRule)
      if (!(rule instanceof TimeRule)) { return false }
      if (!rule.saved) { return false }

      const [block] = rule.test({
        dateTime: new Date(),
        timeSinceStart
      })

      if (block) {
        maxWait = Math.max(maxWait, rule.blockDuration)
      }

      blocked = blocked || block
      blockingRules.push(rule)
    })

    return [blocked, maxWait, blockingRules]
  },

  async checkBlockedTasks (context: Context, buildup: boolean): Promise<[number, Task[]]> {
    context.commit('clearUnusedAllowances')
    const timeSinceStart = await context.dispatch('timeSinceStart')

    const state = context.state
    const currentDate = new Date()
    const lastUpdateDate = new Date(state.lastTimeUpdated)
    const lastUsageDate = new Date(state.lastUsage === false ? 0 : state.lastUsage)
    const millisPassed = currentDate.getTime() - lastUpdateDate.getTime()
    const timePassed = Math.max(millisPassed / 1000, 0)
    const timeSinceLastUpdate = (currentDate.getTime() - lastUsageDate.getTime()) / 1000

    let maxWait = 1
    const blockedTasks: Task[] = []
    const blockedTaskPids: Array<number | string> = []
    const tasks: Task[] = context.getters.tasks

    state.rules.map(jsonRule => {
      if (jsonRule === undefined) { return false }
      const rule = RuleMaker(jsonRule)
      const ruleID = rule.getID()

      if (!(rule instanceof TaskRule)) { return false }
      if (!rule.saved) { return false }

      assert(typeof timePassed === 'number')

      if (buildup && rule.enableAllowance) {
        assert(Object.prototype.hasOwnProperty.call(state.blockAllowances, ruleID))
        // increase allowance for program block rule
        context.commit('addAllowance', {
          rule, timePassed
        })
      }

      let allowanceValid = false
      const [blocked, ruleBlockedTasks] = rule.test({
        dateTime: new Date(),
        timeSinceStart,
        tasks
      })

      if (blocked) {
        if (rule.enableAllowance) {
          const [prevBlocked] = rule.test({
            dateTime: new Date(),
            timeSinceStart,
            tasks
          })

          const canSubtractAllowance = (
            (rule.onlyActiveUsage && timeSinceLastUpdate < 11) ||
            !rule.onlyActiveUsage
          )

          if (prevBlocked && canSubtractAllowance) {
            context.commit('subtractAllowance', {
              rule, timePassed
            })
          }

          allowanceValid = state.blockAllowances[ruleID] > 0
        }

        maxWait = Math.max(maxWait, rule.blockDuration)
      }

      if (allowanceValid) { return }
      ruleBlockedTasks.map(blockedTask => {
        if (blockedTaskPids.indexOf(blockedTask.pid) === -1) {
          blockedTaskPids.push(blockedTask.pid)
          blockedTasks.push(blockedTask)
        }
      })
    })

    return [maxWait, blockedTasks]
  },

  async addRemoteAllowance (context: Context, payload: {
    amount: number
    rule: RemoteRule
    timestamp: number
  }): Promise<[boolean, string]> {
    const amount = payload.amount
    const rule = payload.rule
    const ruleID = rule.getID()
    const timestamp = payload.timestamp
    Misc.assert(rule instanceof RemoteRule)
    let reason = ''

    if (typeof amount !== 'number' || typeof timestamp !== 'number') {
      return [false, 'QR code malformed']
    }

    const now = new Date()
    const ALLOWED_OFFSET = 60 * 5
    const secondsFromEpoch = Math.round(now.getTime() / 1000)
    const maxFromEpoch = secondsFromEpoch + ALLOWED_OFFSET
    const minFromEpoch = secondsFromEpoch - ALLOWED_OFFSET

    if (minFromEpoch > timestamp) {
      return [false, 'Timestamp too old']
    } else if (timestamp > maxFromEpoch) {
      return [false, 'Timestamp too new']
    }

    const stampNow: number = context.getters.getQrcodeTimestamp(ruleID)

    if (timestamp > stampNow) {
      context.commit('setRemoteTimestamp', {
        ruleID, timestamp
      })
      context.commit('addAllowance', {
        rule, timePassed: amount, adjust: false
      })

      const minutes = Math.round(amount / 60.0)
      reason = `added ${minutes}m at ${timestamp}`
      return [true, reason]
    }

    return [false, 'Timestamp replay error']
  },

  async setPassword (context: Context, password: string): Promise<void> {
    context.commit('setPassword', password)
  },

  async unsetPassword (context: Context): Promise<void> {
    context.commit('unsetPassword')
  }
}

export const getters = {
  audioLevel: (state: RuleState): number => state.audioLevel,

  getAllowanceLeft: (state: RuleState) => {
    return (ruleID: string): number => {
      if (Object.prototype.hasOwnProperty.call(state.blockAllowances, ruleID)) {
        return state.blockAllowances[ruleID]
      }

      return 0
    }
  },

  getOptIns: (state: RuleState): Record<string, boolean> => state.optInPomodoros,

  hasOptinPomodoros: (state: RuleState): boolean => {
    for (const ID in state.optInPomodoros) {
      return true
    }

    return false
  },

  getTimeSinceLastUpdate: (state: RuleState): number => {
    const lastUsageDate = new Date(state.lastUsage === false ? 0 : state.lastUsage)
    const currentDate = new Date(state.lastTimeUpdated)
    return (currentDate.getTime() - lastUsageDate.getTime()) / 1000
  },

  blockAllowances: (state: RuleState): Record<string, number> => state.blockAllowances,

  firstOpened: (state: RuleState): Date => {
    const firstOpened = state.firstOpened === null ? Date.now() : state.firstOpened
    return new Date(firstOpened)
  },

  rules: (state: RuleState): BaseRule[] => state.rules.map(jsonRule => RuleMaker(jsonRule)),

  unlockWaits: (state: RuleState): Record<string, number> => state.unlockWaits,

  getUnlockWait: (state: RuleState) => {
    return (ruleID: string): number => {
      if (Object.prototype.hasOwnProperty.call(state.unlockWaits, ruleID)) {
        return state.unlockWaits[ruleID]
      }

      return 0
    }
  },

  getQrcodeTimestamp: (state: RuleState) => {
    return (ruleID: string): number => {
      const stamps = state.qrcodeTimestamps
      if (Object.prototype.hasOwnProperty.call(stamps, ruleID)) {
        return stamps[ruleID]
      }

      return -1
    }
  },

  pomodoroTitle: (state: RuleState): string => state.pomodoroTitle,
  pomodoroStart: (state: RuleState): number => state.pomodoroStart,
  pomodoroNo: (state: RuleState): number => state.pomodoroNo,

  passhash: (state: RuleState): string | false => state.passhash,
  hasPassword: (state: RuleState): boolean => state.passhash !== false,
  isValidPassword: (state: RuleState) => {
    return (password: string): boolean => Misc.makeHash(password) === state.passhash
  },

  killMultiMonitor: (state: RuleState): boolean => state.killMultiMonitor
}

export default { state, mutations, actions, getters }
