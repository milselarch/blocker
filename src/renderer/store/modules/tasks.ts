/**
 * The running process list, refreshed by the app every 250ms.
 */
import TaskGrabber from '@/components/TaskGrabber'
import type { Task } from '@/components/tasky'

export interface TasksState {
  tasks: Task[]
  taskTimestamp: number
  prevTasks: Task[]
  prevTaskTimestamp: number
}

interface Context {
  state: TasksState
  commit: (type: string, payload?: any) => void
}

export const state = (): TasksState => ({
  tasks: [],
  taskTimestamp: 0,
  prevTasks: [],
  prevTaskTimestamp: 0
})

export const mutations = {
  setNewTasks (state: TasksState, newTasks: Task[]): void {
    state.prevTasks = [] // dont need this anymore
    state.prevTaskTimestamp = state.taskTimestamp
    state.tasks = []
    state.tasks = newTasks
    state.taskTimestamp = Date.now()
  }
}

export const actions = {
  async updater (context: Context): Promise<Task[]> {
    let newTasks: Task[] = []

    // a broken process scanner (ps missing flags, permissions, ...) must not
    // take the blocking loops down with it, so report an empty scan instead
    try {
      newTasks = await TaskGrabber.getAll()
    } catch (err) {
      console.error('[tasks] unable to scan the running processes', err)
      return newTasks
    }

    context.commit('setNewTasks', newTasks)
    return newTasks
  }
}

export const getters = {
  tasks: (state: TasksState): Task[] => state.tasks
}

export default { state, mutations, actions, getters }
