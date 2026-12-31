'use strict'

/**
 * End to end test for stored user data: rules written by an older run have to
 * come back after a restart, render in the rules tab and stay on disk.
 */
const { expect } = require('chai')
const { runApp } = require('../runner')
const seed = require('../seed')

const SCENARIO = `
  const vm = {
    $store: document.querySelector('#app').__vue_app__.config.globalProperties.$store
  }
  const tabs = Array.from(document.querySelectorAll('.tabs a'))

  tabs[1].click()
  await new Promise(resolve => setTimeout(resolve, 2000))

  const addButton = document.querySelector('#add-button')
  if (addButton) {
    addButton.click()
    // let the menu finish rendering before reading the labels
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  const options = Array.from(document.querySelectorAll('.dropdown-option'))
    .map(el => el.textContent.replace(/\\s+/g, ' ').trim())

  const rules = vm.$store.state.state.rules.map(rule => ({
    id: rule.ID,
    type: rule.ruleType,
    saved: rule.saved
  }))

  return {
    rules,
    options,
    cards: document.querySelectorAll('div.wrapper div.names, div.wrapper .names').length,
    text: document.querySelector('#app').textContent.replace(/\\s+/g, ' ').trim(),
    // vuex state is a reactive proxy, which can not cross the process boundary
    allowances: JSON.parse(JSON.stringify(vm.$store.state.state.blockAllowances))
  }
`

describe('Persistence', function () {
  this.timeout(300000)

  let userData
  let seeded
  let result

  before(async () => {
    userData = seed.makeUserDataDir()

    seeded = seed.writeState(userData, [
      seed.taskRule({ ID: 'persisted-task', name: 'Visual Studio Code', programName: 'code' }),
      seed.taskRule({
        ID: 'persisted-allowance',
        name: 'Firefox',
        programName: 'firefox',
        enableAllowance: true,
        dailyAllowance: 900,
        maxAllowance: 3600
      })
    ], {
      blockAllowances: { 'persisted-allowance': 600 }
    })

    const scenario = seed.writeScenario(userData, SCENARIO)

    result = await runApp({
      timeout: 300000,
      env: {
        BLOCKER_E2E_USERDATA: userData,
        BLOCKER_E2E_FAKE_TASKS: '0',
        BLOCKER_E2E_SCRIPT: scenario
      }
    })
  })

  it('boots without a fatal error', () => {
    expect(result.fatal).to.equal(undefined)
  })

  it('reads the stored rules back', () => {
    expect(result.scenario.rules.map(rule => rule.id)).to.deep.equal([
      'persisted-task', 'persisted-allowance'
    ])
    expect(result.scenario.rules.map(rule => rule.saved)).to.deep.equal([true, true])
  })

  it('renders the stored rules in the rules tab', () => {
    // one card per stored rule, plus the name of each rule in the list
    expect(result.scenario.cards).to.equal(2)
    expect(result.scenario.text).to.contain('Visual Studio Code')
    expect(result.scenario.text).to.contain('Firefox')

    // the add menu offers every rule type
    expect(result.scenario.options).to.deep.equal([
      'Block Program', 'Time-of-day access', 'Pomodoro', 'Remote allowance'
    ])
  })

  it('keeps the stored allowances', () => {
    // the running app keeps accruing allowance for the enabled rule
    const allowance = result.scenario.allowances['persisted-allowance']
    expect(allowance, JSON.stringify(result.scenario.allowances)).to.be.a('number')
    expect(allowance).to.be.at.least(600)
    expect(allowance).to.be.below(700)
  })

  it('writes the state back to disk', () => {
    const written = seed.readState(userData)

    expect(written.rules.map(rule => rule.ID)).to.deep.equal([
      'persisted-task', 'persisted-allowance'
    ])
    expect(written.version7).to.equal(true)
    // the running app keeps updating its own bookkeeping
    expect(written.lastTimeUpdated).to.be.a('number')
    expect(written.lastTimeUpdated).to.be.greaterThan(seeded.lastTimeUpdated)
  })
})
