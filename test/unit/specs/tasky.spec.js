import { loadWithMocks, forget } from '../helpers/modules'

const TASKY = '@/components/tasky.js'

const PS_OUTPUT = {
  comm: `  PID COMMAND
    1 init
 1001 node
 1002 bash`,
  args: `  PID COMMAND
    1 /sbin/init splash
 1001 node script.js --flag
 1002 -bash`,
  '%cpu': `  PID %CPU
    1 0.0
 1001 12.5
 1002 0.5`
}

function loadTasky ({ platform = 'linux', output = PS_OUTPUT, failures = {} } = {}) {
  const calls = []

  const childProcess = {
    execFile (cmd, args, options, callback) {
      calls.push([cmd, args])
      const column = args[1].split(',')[1]
      if (failures[column]) {
        callback(failures[column])
        return
      }
      callback(null, { stdout: output[column] || '', stderr: '' })
    },
    exec (cmd, options, callback) {
      calls.push([cmd, options])
      callback(null, output.tasklist || '')
    }
  }

  const Tasky = loadWithMocks(TASKY, {
    os: { platform: () => platform },
    child_process: childProcess
  }, [TASKY])

  return { Tasky: new (Tasky.default || Tasky)(), calls }
}

const REAL_PLATFORM = process.platform
const setPlatform = (platform) => Object.defineProperty(process, 'platform', { value: platform })
const resetPlatform = () => Object.defineProperty(process, 'platform', { value: REAL_PLATFORM })

describe('tasky', () => {
  afterEach(() => {
    resetPlatform()
    forget(TASKY)
  })

  it('parses the ps columns into tasks', async () => {
    const { Tasky } = loadTasky()

    const tasks = await Tasky.getUnixTasks({ all: false })
    const byPid = {}
    tasks.forEach(task => { byPid[task.pid] = task })

    expect(byPid['1'].name).to.equal('init')
    expect(byPid['1'].program).to.equal('/sbin/init splash')
    expect(byPid['1'].CPU).to.equal(0)
    expect(byPid['1001'].name).to.equal('node')
    expect(byPid['1001'].program).to.equal('node script.js --flag')
    expect(byPid['1001'].CPU).to.equal(12.5)
    expect(byPid['1001'].platform).to.equal('linux')
  })

  it('returns every task exactly once', async () => {
    const { Tasky } = loadTasky()

    const tasks = await Tasky.getUnixTasks({ all: false })
    const pids = tasks.map(task => task.pid)

    expect(pids).to.deep.equal(['1', '1001', '1002'])
    expect(pids.length).to.equal(new Set(pids).size)
  })

  it('asks ps for each column separately', async () => {
    const { Tasky, calls } = loadTasky()

    await Tasky.getUnixTasks({ all: false })

    expect(calls).to.deep.equal([
      ['ps', ['wwxo', 'pid,comm']],
      ['ps', ['wwxo', 'pid,args']],
      ['ps', ['wwxo', 'pid,%cpu']]
    ])
  })

  it('refuses to read the windows task list on other platforms', async () => {
    const { Tasky } = loadTasky()

    let error = null
    try {
      await Tasky.getWindowsTasks()
    } catch (err) {
      error = err
    }

    expect(error).to.be.an('error')
    expect(error.message).to.contain('Windows only')
  })

  it('parses the windows task list as csv', async () => {
    const output = {
      // `tasklist /v /nh` prints no header row
      tasklist: '"chrome.exe","4242","Console","1","120,000 K","Running","me","0:01:02","Inbox - Chrome"\r\n'
    }

    const { Tasky } = loadTasky({ platform: 'win32', output })
    setPlatform('win32')

    const tasks = await Tasky.getWindowsTasks()

    expect(tasks).to.have.length(1)
    expect(tasks[0].pid).to.equal(4242)
    expect(tasks[0].name).to.equal('Inbox - Chrome')
    expect(tasks[0].program).to.equal('chrome.exe')
    expect(tasks[0].CPU).to.be.a('number')
  })

  it('returns no windows tasks for an empty task list', async () => {
    const { Tasky } = loadTasky({ platform: 'win32', output: { tasklist: 'INFO: No tasks are running.' } })
    setPlatform('win32')

    expect(await Tasky.getWindowsTasks()).to.deep.equal([])
  })
})
