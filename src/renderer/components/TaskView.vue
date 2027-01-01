<template>
  <div id="wrapper">
    <DataTable
      class="tasks-table"
      :rows="tasks"
      :columns="columns"
      :loading="tasks.length === 0 || blocking"
      default-sort="CPU"
      default-sort-direction="desc"
    >
      <template #cell-block="{ row }">
        <button
          class="button is-danger block-button"
          @click="makeNewRule(row)"
        >
          <font-awesome-icon icon="ban" class="icon alt" />
        </button>
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import { toast } from '@/toast'
import DataTable from '@/components/ui/DataTable.vue'
import type { TableColumn } from '@/components/ui/DataTable.vue'
import Misc from '@/misc'
import TaskRule from './rules/TaskRule'
import type { Task } from './tasky'

const emit = defineEmits<{ (event: 'new-rule', rule: TaskRule): void }>()
const store = useStore()
const remote = require('@electron/remote')
const getPpid = require('parent-process-pid')

const BLOCKED_PIDS = [
  remote.getCurrentWebContents().getOSProcessId(),
  remote.process.pid
]

const columns: TableColumn[] = [
  { key: 'name', label: 'Name', class: 'table-column column-name' },
  { key: 'program', label: 'Application', class: 'table-column' },
  { key: 'CPU', label: 'CPU', class: 'table-column', sortable: true, numeric: true },
  { key: 'block', label: 'Block', class: 'table-column' }
]

const tasks = ref<Task[]>([])
const blocking = ref(false)
let destroyed = false

async function makeNewRule (row: Record<string, any>): Promise<void> {
  const task = row as unknown as Task
  blocking.value = true

  const pidList: Array<number | string> = []
  let ppid: number | string | null = task.pid
  while (ppid !== null) {
    pidList.push(ppid)
    ppid = await getPpid(ppid)
    if (ppid !== null) { ppid = Number(ppid) }
  }

  const taskPartOfBlocker = pidList.reduce<boolean>((acc, pid) => {
    return acc || (BLOCKED_PIDS.indexOf(pid) !== -1)
  }, false)

  if (taskPartOfBlocker) {
    toast.open({
      message: "I ain't gonna block myself! Owo",
      type: 'is-danger'
    })
  } else {
    const newRule = new TaskRule({
      name: task.name,
      programName: task.program,
      platform: task.platform
    })

    await store.dispatch('addNewRule', newRule)
    await Misc.sleepAsync(100)
    emit('new-rule', newRule)
  }

  blocking.value = false
}

onMounted(async () => {
  while (!destroyed) {
    tasks.value = store.getters.tasks
    await Misc.sleepAsync(300)
  }
})

onBeforeUnmount(() => { destroyed = true })
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

tr.task, tr.task * {
  font-family: "Abel"
}

:deep(th), :deep(th *) {
  font-family: "Abel"
}

div.tasks-table {
  min-height: 10rem;
  /* background-color: red; */
}

// the cells belong to DataTable (a child component), so the scoped rule has to
// reach into it
:deep(td.table-column) {
  vertical-align: middle;
  word-break: break-all;

  &.column-name {
    width: 40vw;
    max-width: 40vw;
  }
}

button.block-button {
  background-color: transparent;
  border-radius: 0px;
  color: #DDD;

  &:focus {
    color: #DDD;
  }

  &:hover {
    background-color: $danger;
    color: white;
    /* #fe304a #f64a62*/
  }
}

</style>
