import { createRouter, createWebHashHistory } from 'vue-router'
import TaskView from '@/components/TaskView.vue'
import RulesView from '@/components/RulesView.vue'
import SettingsView from '@/components/SettingsView.vue'

/**
 * The three views are rendered as named router views so App.vue can keep them
 * all mounted (they poll the store continuously) and just switch tabs.
 */
export default createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      components: {
        Programs: TaskView,
        Rules: RulesView,
        Settings: SettingsView
      }
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ]
})
