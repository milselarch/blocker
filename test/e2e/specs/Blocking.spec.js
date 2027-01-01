'use strict'

/**
 * End to end test of the whole blocking pipeline: the app scans the real
 * process list, matches it against a stored rule and puts the block view in
 * front of the user.
 */
const { spawn } = require('child_process')
const { expect } = require('chai')
const { runApp } = require('../runner')
const seed = require('../seed')

const TARGET = 'blocker-e2e-target'

const SCENARIO = `
  const wrapper = document.querySelector('#wrapper')
  const deadline = Date.now() + 90000
  let blocked = false

  while (Date.now() < deadline) {
    if (!wrapper.classList.contains('hidden')) { blocked = true; break }
    await new Promise(resolve => setTimeout(resolve, 500))
  }

  const rows = Array.from(document.querySelectorAll('#blockedTasks .block-table tbody tr'))
    .map(row => row.textContent.replace(/\\s+/g, ' ').trim())

  const vm = {
    $store: document.querySelector('#app').__vue_app__.config.globalProperties.$store
  }

  return {
    blocked,
    wrapperClasses: wrapper.className,
    rows,
    tasks: vm.$store.getters.tasks.map(task => task.name),
    rules: vm.$store.state.state.rules.length,
    removeButtonVisible: !!document.querySelector('#blockedTasks .block-table')
  }
`

describe('Blocking', function () {
  this.timeout(300000)

  let target
  let userData
  let result

  before(async () => {
    userData = seed.makeUserDataDir()

    // a busy process the scanner can not miss (it only reports > 0% cpu) whose
    // process name we control, so it can not collide with anything else
    target = spawn(
      process.execPath,
      ['-e', `process.title = '${TARGET}'; for (;;) { Math.sqrt(Date.now()) }`],
      { stdio: 'ignore', detached: true }
    )

    seed.writeState(userData, [
      seed.taskRule({
        // the kernel truncates the process name to 15 characters, the program
        // column keeps the full title
        name: '*blocker-e2e*',
        nameType: 'wildcard',
        programName: `*${TARGET}*`,
        programType: 'wildcard'
      })
    ])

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

  after(() => {
    if (!target) { return }
    try {
      process.kill(-target.pid, 'SIGKILL')
    } catch (err) {
      try { target.kill('SIGKILL') } catch (err2) { /* already gone */ }
    }
  })

  it('boots without a fatal error', () => {
    expect(result.fatal).to.equal(undefined)
  })

  it('scans the processes of the machine', () => {
    expect(result.scenario.tasks).to.be.an('array')
    expect(result.scenario.tasks.some(name => String(name).startsWith('blocker-e2e'))).to.equal(true)
  })

  it('loads the stored rule', () => {
    expect(result.scenario.rules).to.equal(1)
  })

  it('shows the block view while the program is running', () => {
    expect(result.scenario.blocked).to.equal(true)
    expect(result.scenario.wrapperClasses).to.not.contain('hidden')
  })

  it('lists the blocked program', () => {
    expect(result.scenario.rows.join(' ')).to.contain(TARGET)
  })
})
