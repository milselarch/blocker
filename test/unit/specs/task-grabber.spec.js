import { loadWithMocks, forget } from '../helpers/modules'

const GRABBER = '@/components/TaskGrabber.js'
const TASKY = '@/components/tasky.js'

const remoteStub = (pids) => ({
  getCurrentWebContents: () => ({ getOSProcessId: () => pids.webContents }),
  process: { pid: pids.process }
})

const task = (overrides = {}) => ({
  name: 'code',
  program: 'code',
  pid: 2000,
  CPU: 5,
  ...overrides
})

function loadGrabber ({ platform = 'linux', unixTasks = [], windowsTasks = [], pids = { webContents: 1000, process: 1001 } } = {}) {
  // the app does `new Tasky()`, so the stub has to be a constructor
  class FakeTasky {
    getUnixTasks () { return Promise.resolve(unixTasks) }
    getWindowsTasks () { return Promise.resolve(windowsTasks) }
  }

  const TaskGrabber = loadWithMocks(GRABBER, {
    os: { platform: () => platform },
    '@electron/remote': remoteStub(pids),
    './tasky': FakeTasky
  }, [GRABBER, TASKY])

  return TaskGrabber.default || TaskGrabber
}

describe('TaskGrabber', () => {
  afterEach(() => { forget(GRABBER) })

  it('returns the unique unix tasks', async () => {
    const grabber = loadGrabber({
      unixTasks: [task(), task({ pid: 2001, program: 'code --new-window' })]
    })

    const tasks = await grabber.getAll()

    expect(tasks.map(entry => entry.pid)).to.deep.equal([2000, 2001])
  })

  it('drops kernel and process wrapper entries', async () => {
    const grabber = loadGrabber({
      unixTasks: [
        task({ pid: 1, name: 'kworker/0:1', program: '[kworker/0:1]' }),
        task({ pid: 2, name: 'sd-pam', program: '(sd-pam)' }),
        task({ pid: 3, name: 'bash', program: '-bash' })
      ]
    })

    const tasks = await grabber.getAll()

    expect(tasks.map(entry => entry.pid)).to.deep.equal([3])
  })

  it('never reports its own processes', async () => {
    const grabber = loadGrabber({
      unixTasks: [task({ pid: 1000 }), task({ pid: 1001 }), task({ pid: 42 })]
    })

    const tasks = await grabber.getAll()

    expect(tasks.map(entry => entry.pid)).to.deep.equal([42])
  })

  it('filters the window title of the app itself', async () => {
    const original = process.env.TITLE
    process.env.TITLE = 'My Window'

    try {
      const grabber = loadGrabber({
        unixTasks: [task({ name: 'My Window' }), task({ pid: 3000, name: 'other' })]
      })

      const tasks = await grabber.getAll()
      expect(tasks.map(entry => entry.pid)).to.deep.equal([3000])
    } finally {
      if (original === undefined) {
        delete process.env.TITLE
      } else {
        process.env.TITLE = original
      }
    }
  })

  it('keeps only one entry per name and program pair', async () => {
    const grabber = loadGrabber({
      unixTasks: [
        task({ pid: 1 }),
        task({ pid: 2 }),
        task({ pid: 3, program: 'code --other' })
      ]
    })

    const tasks = await grabber.getAll()

    expect(tasks.map(entry => entry.pid)).to.deep.equal([1, 3])
  })

  it('ignores processes that used no cpu', async () => {
    const grabber = loadGrabber({
      unixTasks: [
        task({ pid: 1, CPU: 0 }),
        task({ pid: 2, CPU: 1, name: 'node', program: 'node' })
      ]
    })

    const tasks = await grabber.getAll()

    expect(tasks.map(entry => entry.pid)).to.deep.equal([2])
  })

  it('uses tasklist on windows and drops unknown window titles', async () => {
    const grabber = loadGrabber({
      platform: 'win32',
      windowsTasks: [
        task({ pid: 10, name: 'Visual Studio Code' }),
        task({ pid: 11, name: 'N/A' }),
        undefined
      ]
    })

    const tasks = await grabber.getAll()

    expect(tasks.map(entry => entry.pid)).to.deep.equal([10])
  })
})
