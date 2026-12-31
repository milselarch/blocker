import fs from 'fs'
import path from 'path'
import RuleMaker from '@/components/rules/RuleMaker.js'
import TaskRule from '@/components/rules/TaskRule.js'
import TimeRule from '@/components/rules/TimeRule.js'
import PomodoroRule from '@/components/rules/PomodoroRule.js'
import RemoteRule from '@/components/rules/RemoteRule.js'

/**
 * The rules are the only thing the user would really lose, and they live on
 * disk as plain json (see test/unit/fixtures/persisted-state.json, written by
 * the current implementation). These tests pin that format down: whatever the
 * Vue 3/TS port does internally, it has to keep reading and writing this.
 */
const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../fixtures/persisted-state.json'), 'utf8')
)

describe('rule persistence', () => {
  const persisted = fixture.state.state
  const ruleJson = persisted.rules
  const byType = {}
  ruleJson.forEach(json => { byType[json.ruleType] = json })

  it('keeps the shape of the persisted state', () => {
    expect(Object.keys(persisted).sort()).to.deep.equal([
      'audioLevel', 'blockAllowances', 'firstOpened', 'killMultiMonitor',
      'lastTimeUpdated', 'lastUsage', 'optInPomodoros', 'passhash',
      'pomodoroNo', 'pomodoroStart', 'pomodoroTitle', 'qrcodeTimestamps',
      'rules', 'unlockWaitTimes', 'unlockWaits', 'version7'
    ])
  })

  it('rehydrates each stored rule into its class', () => {
    expect(RuleMaker(byType.TASK)).to.be.instanceOf(TaskRule)
    expect(RuleMaker(byType['TIME-OF-DAY'])).to.be.instanceOf(TimeRule)
    expect(RuleMaker(byType.POMODORO)).to.be.instanceOf(PomodoroRule)
    expect(RuleMaker(byType.REMOTE)).to.be.instanceOf(RemoteRule)
    // a remote rule is also a task rule, that is what the block checks rely on
    expect(RuleMaker(byType.REMOTE)).to.be.instanceOf(TaskRule)
  })

  it('round trips every rule without changing the stored json', () => {
    ruleJson.forEach(json => {
      const rule = RuleMaker(json)

      expect(rule.jsonify(), json.ID).to.deep.equal(json)
      expect(rule.hasChanged(json), json.ID).to.equal(false)
      expect(rule.saved).to.equal(true)
      expect(rule.getID()).to.equal(json.ID)
    })
  })

  it('preserves the specific fields of each rule type', () => {
    const task = RuleMaker(byType.TASK)
    expect(task.name).to.equal('Visual Studio Code')
    expect(task.nameType).to.equal('text')
    expect(task.programType).to.equal('wildcard')
    expect(task.dailyAllowance).to.equal(1800)
    expect(task.maxAllowance).to.equal(3600)
    expect(task.onlyActiveUsage).to.equal(true)

    const time = RuleMaker(byType['TIME-OF-DAY'])
    expect(time.getStartSecs()).to.equal(22 * 3600)
    expect(time.getEndSecs()).to.equal(6 * 3600)
    expect(time.startWait).to.equal(120)

    const pomodoro = RuleMaker(byType.POMODORO)
    expect(pomodoro.duration).to.equal(25)
    expect(pomodoro.shortBreak).to.equal(5)
    expect(pomodoro.longBreak).to.equal(15)
    expect(pomodoro.optIn).to.equal(true)

    const remote = RuleMaker(byType.REMOTE)
    expect(remote.secret).to.equal('abcd1234')
  })

  it('refuses unknown rule types', () => {
    expect(() => RuleMaker({ ruleType: 'UNKNOWN' })).to.throw()
    expect(() => RuleMaker({})).to.throw()
  })

  it('falls back to defaults for fields an older version did not write', () => {
    const legacy = {
      ruleType: 'TASK',
      platform: 'linux',
      timestamp: 1600000000000,
      ID: 'old-rule',
      name: 'slack',
      programName: 'slack'
    }

    const rule = RuleMaker(legacy)
    expect(rule.saved).to.equal(false)
    expect(rule.locked).to.equal(false)
    expect(rule.blockDuration).to.equal(300)
    expect(rule.lockTime).to.equal(300)
    expect(rule.nameType).to.equal('text')
    expect(rule.onlyActiveUsage).to.equal(false)
    expect(rule.enableAllowance).to.equal(false)
    expect(rule.dailyAllowance).to.equal(1800)
    expect(rule.maxAllowance).to.equal(3600)
  })

  it('only generates a secret for remote rules that do not have one', () => {
    const remote = RuleMaker({
      ruleType: 'REMOTE',
      platform: 'linux',
      timestamp: 1600000000000,
      ID: 'no-secret',
      name: 'firefox',
      programName: 'firefox'
    })

    expect(remote.secret).to.be.a('string')
    expect(remote.secret).to.have.length(4)
    expect(remote.jsonify().secret).to.equal(remote.secret)
  })

  it('keeps the allowances and timestamps keyed by rule id', () => {
    const ruleIds = persisted.rules.map(json => json.ID)

    expect(persisted.blockAllowances).to.have.property('task-1', 1200)
    expect(persisted.blockAllowances).to.have.property('remote-1', 600)
    expect(persisted.qrcodeTimestamps).to.have.property('remote-1')
    expect(persisted.optInPomodoros).to.have.property('pomo-1')

    // only rules that carry an allowance (task/remote) have an entry
    Object.keys(persisted.blockAllowances).forEach(ruleID => {
      expect(ruleIds, ruleID).to.include(ruleID)
    })
    Object.keys(persisted.optInPomodoros).forEach(ruleID => {
      expect(ruleIds, ruleID).to.include(ruleID)
    })
  })
})
