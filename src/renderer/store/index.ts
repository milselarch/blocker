import { createStore } from 'vuex'
import { createPersistedState } from '../persist'
import ruleState from './modules/state'
import tasks from './modules/tasks'
import type { RuleState } from './modules/state'
import type { TasksState } from './modules/tasks'

export interface StoreState {
  state: RuleState
  tasks: TasksState
}

const store = createStore({
  modules: {
    state: ruleState,
    tasks
  },
  // keep vuex's strict mode in development to catch mutations outside of handlers
  strict: process.env.NODE_ENV !== 'production',
  plugins: [createPersistedState()]
})

export default store
