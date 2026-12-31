/*
Adapted from tasklist, but with proper UTF-8 encodings.

Shells out to `tasklist` on windows and `ps` elsewhere and normalises the
result into `Task` objects (`name` = window title / process name,
`program` = executable / full command line, `CPU` = cpu time or %).
*/
import childProcess from 'child_process'
import util from 'util'
import OS from 'os'
import path from 'path'
import pify from 'pify'
import neatCsv from 'neat-csv'
import sec from 'sec'

const platform = OS.platform()
const execFile = util.promisify(childProcess.execFile as any) as (
  file: string, args: string[], options?: Record<string, unknown>
) => Promise<{ stdout: string, stderr: string }>

const TEN_MEGABYTES = 1000 * 1000 * 10

export class Task {
  pid: number | string
  name: string
  program: string
  CPU: number

  constructor (pid?: number | string, name?: string, program?: string, CPU?: number) {
    this.pid = pid as number
    this.name = name as string
    this.program = program as string
    this.CPU = CPU as number
  }

  get platform (): string {
    return platform
  }

  setName (name: string): void { this.name = name }
  setProgram (program: string): void { this.program = program }
  setCPU (CPU: number): void { this.CPU = CPU }

  isFilled (): boolean {
    return (
      (this.pid !== undefined) &&
      (this.name !== undefined) &&
      (this.program !== undefined) &&
      (this.CPU !== undefined)
    )
  }

  print (): void {
    console.log(this.pid, this.name, this.program, this.CPU)
  }
}

type TaskCallback = (task: Task) => void | Promise<void>

class Tasky {
  async getWindowsTasks (callback: TaskCallback = () => {}): Promise<Task[]> {
    if (process.platform !== 'win32') {
      throw new Error('Windows only')
    }

    const headers = [
      'imageName',
      'pid',
      'sessionName',
      'sessionNumber',
      'memUsage',
      'status',
      'username',
      'cpuTime',
      'windowTitle'
    ]

    // `@chcp 65001 >nul` ensures the output is UTF-8
    const cmd = '@chcp 65001 >nul & tasklist /v /nh /fo csv'
    const stdout = await pify(childProcess.exec)(cmd, { encoding: 'UTF-8' })

    // `INFO:` means no matching tasks
    if (String(stdout).startsWith('INFO:')) { return [] }

    const data = await neatCsv(stdout, { headers })
    const tasks: Task[] = []

    for (const rawtask of data) {
      const pid = Number(rawtask.pid)
      const name = rawtask.windowTitle
      const program = rawtask.imageName
      const cpuTime = sec(rawtask.cpuTime)
      const task = new Task(pid, name, program, cpuTime)
      await callback(task)
      tasks.push(task)
    }

    return tasks
  }

  async getUnixTasks (options: { all?: boolean } = {}, callback: TaskCallback = () => {}): Promise<Task[]> {
    const headers = ['comm', 'args', '%cpu']
    const flags = (options.all === false ? '' : 'a') + 'wwxo'
    const ret: Record<string, Task> = {}
    const tasks: Task[] = []

    await Promise.all(headers.map(async cmd => {
      const { stdout } = await execFile(
        'ps', [flags, `pid,${cmd}`], { maxBuffer: TEN_MEGABYTES }
      )

      for (let line of stdout.trim().split('\n').slice(1)) {
        line = line.trim()
        const [pid] = line.split(' ', 1)
        const value = line.slice(pid.length + 1).trim()

        if (value === undefined) {
          throw new Error('WTF')
        } else if (ret[pid] === undefined) {
          ret[pid] = new Task(pid)
        }

        if (cmd === 'comm') {
          ret[pid].setName(path.basename(value))
        } else if (cmd === '%cpu') {
          ret[pid].setCPU(Number.parseFloat(value))
        } else if (cmd === 'args') {
          ret[pid].setProgram(value)
        } else {
          throw new Error(`WRONG CMD ${cmd}`)
        }

        if (ret[pid].isFilled()) {
          tasks.push(ret[pid])
          await callback(ret[pid])
        }
      }
    }))

    return tasks
  }
}

export default Tasky
