import moment from 'moment'

import BaseRule from '@/components/rules/BaseRule.js'
import TaskRule from '@/components/rules/TaskRule.js'
import TimeRule from '@/components/rules/TimeRule.js'
import PomodoroRule from '@/components/rules/PomodoroRule.js'
import RemoteRule from '@/components/rules/RemoteRule.js'
import RuleMaker from '@/components/rules/RuleMaker.js'
import BLOCK_STATES from '@/components/blockStates'

describe('BaseRule', () => {
  it('requires the rule type to match the class', () => {
    expect(() => new BaseRule({ ruleType: 'NOPE' })).to.throw()
    const rule = new BaseRule({ ruleType: 'BASERULE' })
    expect(rule.platform).to.be.a('string')
    expect(rule.timestamp).to.be.a('number')
    expect(rule.getID()).to.be.a('string')
  })

  it('serialises to json and detects changes', () => {
    const rule = new BaseRule({ ruleType: 'BASERULE', blockDuration: 300 })
    const json = rule.jsonify()
    expect(json.ruleType).to.equal('BASERULE')
    expect(json.blockDuration).to.equal(300)
    expect(rule.hasChanged({ blockDuration: 300 })).to.equal(false)
    expect(rule.hasChanged({ blockDuration: 600 })).to.equal(true)
  })

  it('locks and unlocks', () => {
    const rule = new BaseRule({ ruleType: 'BASERULE' })
    expect(rule.locked).to.equal(false)
    rule.lock()
    expect(rule.locked).to.equal(true)
    rule.unlock()
    expect(rule.locked).to.equal(false)
  })
})

describe('TaskRule', () => {
  const makeRule = (overrides = {}) => new TaskRule({
    name: 'Visual Studio Code',
    nameType: 'text',
    programName: 'code',
    programType: 'text',
    platform: 'linux',
    ...overrides
  })

  const task = (overrides = {}) => ({
    name: 'Visual Studio Code',
    program: 'code',
    platform: 'linux',
    pid: 1234,
    ...overrides
  })

  it('matches tasks by name and program', () => {
    const rule = makeRule()
    expect(rule.test({ tasks: [task()] })).to.deep.equal([true, [task()]])
    expect(rule.test({ tasks: [task({ name: 'Spotify' })] })).to.deep.equal([false, []])
  })

  it('ignores tasks from other platforms', () => {
    const rule = makeRule()
    expect(rule.testTask(task({ platform: 'win32' }))).to.equal(false)
  })

  it('supports wildcard and regex patterns', () => {
    const wildcard = makeRule({ name: '*Studio*', nameType: 'wildcard' })
    expect(wildcard.testTask(task())).to.equal(true)

    const regex = makeRule({ name: '^Visual.*Code$', nameType: 'regex' })
    expect(regex.testTask(task())).to.equal(true)
    expect(regex.testTask(task({ name: 'Code' }))).to.equal(false)
  })

  it('strips window title suffixes for text matches', () => {
    const rule = makeRule()
    // windows task names look like "file - app?pid:1234"
    expect(rule.testTask(task({ name: 'Visual Studio Code?pid:1' }))).to.equal(true)
  })

  it('round trips through jsonify', () => {
    const rule = makeRule({ dailyAllowance: 600, enableAllowance: true })
    const json = rule.jsonify()
    expect(json.nameType).to.equal('text')
    expect(json.dailyAllowance).to.equal(600)
    expect(json.enableAllowance).to.equal(true)
    expect(rule.hasChanged(json)).to.equal(false)
  })

  it('validates allowances', () => {
    const rule = makeRule()
    expect(() => rule.setDailyAllowance(-1)).to.throw()
    expect(() => rule.setDailyAllowance('nope')).to.throw()
    expect(() => rule.setName('x', 'nope')).to.throw()
  })
})

describe('TimeRule', () => {
  const at = (hours, minutes) => {
    const date = new Date(2021, 4, 11, hours, minutes, 0)
    return date
  }

  it('accepts durations, timestamps and dates for its boundaries', () => {
    const rule = new TimeRule({
      startTime: moment.duration({ hours: 22 }),
      endTime: moment.duration({ hours: 6 })
    })
    expect(rule.getStartSecs()).to.equal(22 * 3600)
    expect(rule.getEndSecs()).to.equal(6 * 3600)
    expect(rule.getMomentStart().format('HH:mm')).to.equal('22:00')
    expect(rule.getMomentEnd().format('HH:mm')).to.equal('06:00')

    const fromDate = new TimeRule({ startTime: at(8, 30), endTime: at(17, 45) })
    expect(fromDate.getStartSecs()).to.equal(8 * 3600 + 30 * 60)
    expect(fromDate.getEndSecs()).to.equal(17 * 3600 + 45 * 60)
  })

  it('blocks inside the window of a same day rule', () => {
    const rule = new TimeRule({
      startTime: moment.duration({ hours: 8 }),
      endTime: moment.duration({ hours: 17 })
    })
    expect(rule.test({ dateTime: at(12, 0) })).to.deep.equal([true, []])
    expect(rule.test({ dateTime: at(18, 0) })).to.deep.equal([false, []])
  })

  it('blocks inside the window of an overnight rule', () => {
    const rule = new TimeRule({
      startTime: moment.duration({ hours: 22 }),
      endTime: moment.duration({ hours: 6 })
    })
    expect(rule.test({ dateTime: at(23, 30) })[0]).to.equal(true)
    expect(rule.test({ dateTime: at(2, 0) })[0]).to.equal(true)
    expect(rule.test({ dateTime: at(12, 0) })[0]).to.equal(false)
  })

  it('blocks during the initial wait period', () => {
    const rule = new TimeRule({
      startTime: moment.duration({ hours: 8 }),
      endTime: moment.duration({ hours: 17 }),
      startWait: 60
    })
    expect(rule.test({ dateTime: at(12, 0), timeSinceStart: 30 })[0]).to.equal(true)
    expect(rule.test({ dateTime: at(12, 0), timeSinceStart: 61 })[0]).to.equal(true)
  })

  it('serialises its boundaries as seconds', () => {
    const rule = new TimeRule({
      startTime: moment.duration({ hours: 8 }),
      endTime: moment.duration({ hours: 17 }),
      startWait: 120
    })
    const json = rule.jsonify()
    expect(json.startTime).to.equal(8 * 3600)
    expect(json.endTime).to.equal(17 * 3600)
    expect(json.startWait).to.equal(120)
  })

  it('detects changes to its boundaries', () => {
    const rule = new TimeRule({
      startTime: moment.duration({ hours: 8 }),
      endTime: moment.duration({ hours: 17 }),
      startWait: 120
    })
    expect(rule.hasChanged({
      startTime: moment.duration({ hours: 8 }),
      endTime: moment.duration({ hours: 17 }),
      startWait: 120
    })).to.equal(false)
    expect(rule.hasChanged({ startWait: 60 })).to.equal(true)
    expect(rule.hasChanged({ endTime: moment.duration({ hours: 18 }) })).to.equal(true)
  })
})

describe('PomodoroRule', () => {
  const start = new Date(2021, 4, 11, 9, 0, 0).getTime()

  it('walks through ongoing, break and prompt states', () => {
    const rule = new PomodoroRule({ duration: 25, shortBreak: 5, longBreak: 15 })
    const minutes = minutesAfterStart => start + minutesAfterStart * 60 * 1000

    expect(rule.test({ start, pomodoroNo: 1, timeNow: minutes(10) })).to.equal(PomodoroRule.STATES.ongoing)
    expect(rule.test({ start, pomodoroNo: 1, timeNow: minutes(27) })).to.equal(PomodoroRule.STATES.break)
    expect(rule.test({ start, pomodoroNo: 1, timeNow: minutes(45) })).to.equal(PomodoroRule.STATES.prompt)
  })

  it('uses the long break for the fourth pomodoro', () => {
    const rule = new PomodoroRule({ duration: 25, shortBreak: 5, longBreak: 15 })
    const minutes = minutesAfterStart => start + minutesAfterStart * 60 * 1000

    expect(rule.test({ start, pomodoroNo: 3, timeNow: minutes(28) })).to.equal(PomodoroRule.STATES.break)
    expect(rule.test({ start, pomodoroNo: 3, timeNow: minutes(45) })).to.equal(PomodoroRule.STATES.prompt)
  })

  it('round trips through jsonify', () => {
    const rule = new PomodoroRule({ duration: 50, shortBreak: 10, longBreak: 30, optIn: true })
    const json = rule.jsonify()
    expect(json.duration).to.equal(50)
    expect(json.shortBreak).to.equal(10)
    expect(json.longBreak).to.equal(30)
    expect(json.optIn).to.equal(true)
    expect(rule.hasChanged(json)).to.equal(false)
  })

  it('only leaves the work phase strictly between start and the duration', () => {
    const rule = new PomodoroRule({ duration: 25, shortBreak: 5, longBreak: 15 })

    expect(rule.test({ start, pomodoroNo: 1, timeNow: start })).to.equal(PomodoroRule.STATES.unblock)
    expect(rule.test({ start, pomodoroNo: 1, timeNow: start + 25 * 60000 })).to.equal(PomodoroRule.STATES.unblock)
  })

  it('reports the seconds left of the current pomodoro', () => {
    const rule = new PomodoroRule({ duration: 25 })

    expect(rule.secondsLeft(start, 25)).to.equal(0)
    expect(rule.secondsLeft(Date.now() - 60 * 1000, 25)).to.be.closeTo(24 * 60, 5)
  })

  it('accepts dates for the start and now values', () => {
    const rule = new PomodoroRule({ duration: 25, shortBreak: 5 })
    const startDate = new Date(2021, 4, 11, 9, 0, 0)
    const now = new Date(startDate.getTime() + 10 * 60 * 1000)

    expect(rule.test({ start: startDate, pomodoroNo: 1, timeNow: now }))
      .to.equal(PomodoroRule.STATES.ongoing)
  })
})

describe('RemoteRule', () => {
  const makeRule = (overrides = {}) => new RemoteRule({
    platform: 'linux',
    name: 'Firefox',
    programName: 'firefox',
    ...overrides
  })

  it('is a task rule with its own type', () => {
    const rule = makeRule()

    expect(rule).to.be.instanceOf(TaskRule)
    expect(RemoteRule.RULE_TYPE).to.equal('REMOTE')
    expect(rule.constructor.RULE_TYPE).to.equal('REMOTE')
    expect(rule.jsonify().ruleType).to.equal('REMOTE')
  })

  it('generates a secret when it is created without one', () => {
    const rule = makeRule()

    expect(rule.secret).to.be.a('string')
    expect(rule.secret).to.have.length(4)
    expect(makeRule().secret).to.not.equal(rule.secret)
  })

  it('keeps a given secret', () => {
    expect(makeRule({ secret: 'deadbeef' }).secret).to.equal('deadbeef')
  })

  it('allows a very large maximum allowance by default', () => {
    const rule = makeRule()

    expect(rule.enableAllowance).to.equal(true)
    expect(rule.dailyAllowance).to.equal(0)
    expect(rule.maxAllowance).to.equal(24 * 3600)
  })

  it('detects changes to its secret', () => {
    const rule = makeRule({ secret: 'abcd' })

    expect(rule.hasChanged({ secret: 'abcd' })).to.equal(false)
    expect(rule.hasChanged({ secret: 'ef01' })).to.equal(true)
  })
})

describe('RuleMaker', () => {
  it('maps every rule type to its class', () => {
    const cases = [
      [TaskRule, { name: 'a', programName: 'b' }],
      [TimeRule, {}],
      [PomodoroRule, {}],
      [RemoteRule, { name: 'a', programName: 'b' }]
    ]

    cases.forEach(([Class, extra]) => {
      const rule = RuleMaker({ ruleType: Class.RULE_TYPE, platform: 'linux', ...extra })
      expect(rule).to.be.instanceOf(Class)
    })
  })

  it('rejects unknown types', () => {
    expect(() => RuleMaker({ ruleType: 'NOPE' })).to.throw()
  })

  it('keeps the identity of the stored rule', () => {
    const source = new TaskRule({ platform: 'linux', ID: 'kept-id', timestamp: 123, name: 'a', programName: 'b' })
    const rehydrated = RuleMaker(source.jsonify())

    expect(rehydrated.getID()).to.equal('kept-id')
    expect(rehydrated.timestamp).to.equal(123)
  })
})

describe('blockStates', () => {
  it('is shared by the app and the store', () => {
    expect(BLOCK_STATES.ALL).to.include('blocked')
    expect(BLOCK_STATES.blocked).to.equal('blocked')
  })
})
