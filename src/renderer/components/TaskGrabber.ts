/**
 * Wraps the platform process scanner and hides the app's own processes from the
 * block rules (blocking yourself would be a neat way to bypass the blocker).
 */
import Tasky from './tasky'
import type { Task } from './tasky'

const tasky = new Tasky()

const OS = require('os')
const remote = require('@electron/remote')

const platform: string = OS.platform()

const BLOCKED_PIDS: Array<number | string> = [
  remote.getCurrentWebContents().getOSProcessId(),
  remote.process.pid
]

class TaskGrabber {
  async getWindowsTasks (): Promise<Task[]> {
    return (
      await tasky.getWindowsTasks()
    ).filter(task => {
      if (task === undefined) { return false }
      return task.name !== 'N/A'
    })
  }

  async getUnixTasks (): Promise<Task[]> {
    return (
      await tasky.getUnixTasks({ all: false })
    ).filter(task => {
      const program = task.program
      const wrapChars = program[0] + program[program.length - 1]
      if (wrapChars === '[]' || wrapChars === '()') { return false }
      return true
    })
  }

  getUniqueTasks (tasks: Task[]): Task[] {
    const uniqueTasks: Task[] = []
    const taskMapping: Record<string, Record<string, boolean>> = {}

    tasks.map(currentTask => {
      let isUnique = true
      const name = currentTask.name
      const program = currentTask.program

      if (taskMapping[name] === undefined) {
        taskMapping[name] = {}
      }

      if (taskMapping[name][program] === true) {
        isUnique = false
      } else {
        taskMapping[name][program] = true
      }

      if (isUnique && currentTask.CPU > 0) {
        uniqueTasks.push(currentTask)
      }
    })

    return uniqueTasks
  }

  async getAll (): Promise<Task[]> {
    let tasks: Task[]

    if (platform === 'win32') {
      tasks = await this.getWindowsTasks()
    } else {
      tasks = await this.getUnixTasks()
    }

    tasks = tasks.filter(task => {
      if (BLOCKED_PIDS.indexOf(task.pid) !== -1) {
        return false
      }

      if (task.name === process.env.TITLE) {
        return false
      }

      return true
    })

    return this.getUniqueTasks(tasks)
  }
}

export default new TaskGrabber()
