<template>
  <div
    id="wrapper"
    :class="{
      hidden: (
        (state === BLOCK_STATES.unblocked) ||
        (state === BLOCK_STATES.allowing)
      ) || !allowVisible
    }"
  >
    <LoadingOverlay :active="loading" full-page />

    <div id="content">
      <h2 id="title">Blocked</h2>
      <h2
        id="auto-close"
        :class="{ invisible: displayCount === 1 || !killMultiMonitor }"
      >
        ━━━━&nbsp;&nbsp;
        AUTO CLOSING IN {{ monitorTimeLeft }}
        &nbsp;&nbsp;━━━━
      </h2>

      <section class="buttons">
        <button
          @click="startPomodoro"
          class="button is-info"
          :disabled="!alarmOn && (!pomodoroPromptActivated || !pomodoroTitleValid)"
          v-show="blockList.indexOf(true) === 2"
        >
          {{ pomodoroButtonText }}
        </button>

        <button
          @click="removeTasks"
          class="button is-info"
          :disabled="blockedTasks.length === 0"
          v-show="blockedTasks.length > 0"
        >
          Remove programs
        </button>

        <button
          @click="clickAllow"
          class="button wait-button is-warning"
          :disabled="!(state === BLOCK_STATES.blocked || state === BLOCK_STATES.waited)"
        >
          {{ allowText }}
        </button>

        <button
          class="button wait-button is-info"
          :class="{ invisible: !pomodoroResettable }"
          @click="resetPomodoros"
        >
          <font-awesome-icon :icon="'history'" class="rule-icon large icon alt" />
        </button>
      </section>

      <div id="blockedPomodoros" v-show="blockList.indexOf(true) === 2">
        <p class="pomodoro-reason" v-if="!pomodoroPromptActivated">
          {{ pomodoroTitle }}
        </p>

        <textarea
          id="pomodoro-title"
          cols="30"
          rows="2"
          v-if="pomodoroPromptActivated"
          v-model="pomodoroTitle"
          :disabled="alarmOn"
          :placeholder="pomodoroPlaceholder"
        ></textarea>

        <br/>

        <button
          id="remove-optins"
          @click="removeOptins"
          v-show="hasOptinPomodoros && pomodoroPromptActivated"
          :disabled="alarmOn"
          class="button is-info"
        >
          Remove Opt-in Pomodoros
        </button>

        <div id="PomodoroTracker">
          <div
            v-for="k in 4"
            :key="k - 1"
            :class="{ off: pomodoroDone(k - 1), current: isCurrentPomodoro(k - 1) }"
            class="pomodoro-bar"
          ></div>
        </div>

        <DataTable
          class="block-table"
          v-if="!pomodoroPromptActivated"
          :rows="pomodoroRows"
          :columns="pomodoroColumns"
        >
          <template #cell-duration="{ row }">{{ row.duration }}m</template>
          <template #cell-shortBreak="{ row }">
            {{ getTimeLeft(row.duration, row.shortBreak, false, dateNow) }}
          </template>
          <template #cell-longBreak="{ row }">
            {{ getTimeLeft(row.duration, row.longBreak, true, dateNow) }}
          </template>
        </DataTable>
      </div>

      <div id="blockedTimes" v-show="blockList.indexOf(true) === 1">
        <DataTable
          class="block-table"
          :rows="timeBlockRows"
          :columns="timeBlockColumns"
        >
          <template #cell-startTime="{ row }">
            {{ row.rule.getMomentStart().format('hh:mm A') }}
          </template>
          <template #cell-endTime="{ row }">
            {{ row.rule.getMomentEnd().format('hh:mm A') }}
          </template>
          <template #cell-startWait="{ row }">
            {{ parseInt(String(timeSinceStart())) }} / {{ Number(row.rule.startWait) }}s
          </template>
        </DataTable>
      </div>

      <div id="blockedTasks" v-show="blockList.indexOf(true) === 0">
        <DataTable
          class="block-table"
          :rows="blockedTasks"
          :columns="taskColumns"
        >
          <template #cell-CPU="{ row }">{{ Number(row.CPU) }}</template>
        </DataTable>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import { Howl } from 'howler'
import { toast } from '@/toast'
import assert from '@/assert'
import Misc from '@/misc'
import BLOCK_STATES from './blockStates'
import type { BlockState } from './blockStates'
import DataTable from '@/components/ui/DataTable.vue'
import type { TableColumn } from '@/components/ui/DataTable.vue'
import LoadingOverlay from '@/components/ui/LoadingOverlay.vue'
import type { Task } from './tasky'
import type TimeRule from './rules/TimeRule'
import type PomodoroRule from './rules/PomodoroRule'

const props = withDefaults(defineProps<{ allowVisible?: boolean }>(), {
  allowVisible: true
})

const emit = defineEmits<{
  (event: 'on-state', state: BlockState): void
  (event: 'block-progress', progress: number): void
}>()

const store = useStore()

const remote = require('@electron/remote')
const PS = require('ps-node')
const OS = require('os')
const exec = require('child_process').exec

const PLATFORM = OS.platform()
// production builds run in "live" mode: fullscreen, always on top, closes blocked programs
const LIVE = process.env.NODE_ENV === 'production'
// development gives you a 10x speed up on the wait timers
const WAIT_DISCOUNT = process.env.NODE_ENV === 'development' ? 10 : 1

const electronWindow = remote.getCurrentWindow()
electronWindow.setMenuBarVisibility(true)

const state = ref<BlockState>('unblocked')
const loading = ref(false)
const audioStart = ref<number | null>(null)
const drainMultiplier = ref(1)
const timeWaited = ref(0)
const lastUpdate = ref(-1)
const maxWait = ref(1)
const blockStart = ref(-1)
const multiMonitorStart = ref(-1)
const displayCount = ref(1)
const monitorTimeLeft = ref(-1)
const monitorWait = 10
const dateNow = ref(new Date())
const isTimeBlocked = ref(false)
const timeBlocks = ref<TimeRule[]>([])
const pomodoroPromptActivated = ref(true)
const alarmOn = ref(false)
const pomodoroTitle = ref('')
const activateBreak = ref(false)
const blockingPomodoros = ref<PomodoroRule[]>([])
const blockedTasks = ref<Task[]>([])
const longestPomodoroBreak = ref(0)
const longestPomodoroDuration = ref(0)

let destroyed = false
let taskCheckCounter = 0

const audio = new Howl({
  src: require('@/assets/sounds/analog-watch-alarm.mp3'),
  autoplay: false,
  loop: true,
  volume: 0.5
})

const pomodoroNow = computed(() => {
  const current: number = store.getters.pomodoroNo
  return pomodoroPromptActivated.value ? (current + 1) % 4 : current
})

const pomodoroResettable = computed(() => {
  if (longestPomodoroBreak.value === 0) { return false }

  const timeNow = dateNow.value.getTime()
  const pomodoroStart: number = store.getters.pomodoroStart
  const breakStart = pomodoroStart + longestPomodoroDuration.value * 60 * 1000
  const maxSecondsLeft = Misc.getSecondsLeft(
    breakStart, longestPomodoroBreak.value * 60, timeNow
  )

  if (!pomodoroPromptActivated.value || pomodoroNow.value === 0) {
    return false
  }

  return maxSecondsLeft <= 0
})

const pomodoroTitleValid = computed(() => Misc.countUniqueWords(pomodoroTitle.value) >= 10)
const hasOptinPomodoros = computed(() => store.getters.hasOptinPomodoros)
const killMultiMonitor = computed(() => store.getters.killMultiMonitor)

const pomodoroButtonText = computed(() => {
  if (alarmOn.value) { return 'Stop alarm' }

  if (pomodoroPromptActivated.value) {
    const wordCount = Misc.countUniqueWords(pomodoroTitle.value)
    return wordCount >= 10 ? 'Start pomodoro' : `${wordCount}/10 word description`
  }

  return 'Taking a break'
})

const pomodoroPlaceholder = computed(() => {
  const placeholder: string = store.getters.pomodoroTitle
  return String(placeholder).trim() === '' ? 'Type what this pomodoro is for' : placeholder
})

const blockList = computed(() => {
  const list = [
    blockedTasks.value.length > 0,
    isTimeBlocked.value,
    blockingPomodoros.value.length > 0
  ]

  list.forEach(block => assert(typeof block === 'boolean'))
  return list
})

const needsBlocking = computed(() => blockList.value.includes(true))

const allowText = computed(() => {
  if (state.value === BLOCK_STATES.blocked || state.value === BLOCK_STATES.waiting) {
    return 'Wait a while'
  }

  if (state.value === BLOCK_STATES.waited || state.value === BLOCK_STATES.allowing) {
    return 'Gimme a while'
  }

  return 'Meh'
})

const progress = computed(() => Math.min(Math.max(timeWaited.value / maxWait.value, 0), 1))

const taskColumns: TableColumn[] = [
  { key: 'name', label: 'Name', class: 'table-column column-name' },
  { key: 'program', label: 'Application', class: 'table-column' },
  { key: 'CPU', label: 'CPU', class: 'table-column', numeric: true }
]

const pomodoroColumns: TableColumn[] = [
  { key: 'duration', label: 'Duration', class: 'table-column column-name', numeric: true },
  { key: 'shortBreak', label: 'Short Break', class: 'table-column pomodoro-break', numeric: true },
  { key: 'longBreak', label: 'Long Break', class: 'table-column', numeric: true }
]

const timeBlockColumns: TableColumn[] = [
  { key: 'startTime', label: 'Start Time', class: 'table-column column-name' },
  { key: 'endTime', label: 'End Time', class: 'table-column' },
  { key: 'startWait', label: 'Start Wait', class: 'table-column', numeric: true }
]

/** the pomodoro tables are described by rule fields, the table wants plain rows */
const pomodoroRows = computed(() => blockingPomodoros.value.map((rule, index) => ({
  ID: `${rule.getID()}-${index}`,
  duration: rule.duration,
  shortBreak: rule.shortBreak,
  longBreak: rule.longBreak
})))

const timeBlockRows = computed(() => timeBlocks.value.map((rule, index) => ({
  ID: `${rule.getID()}-${index}`,
  rule
})))

function pomodoroDone (pomodoroNo: number): boolean {
  return pomodoroNo > pomodoroNow.value
}

function isCurrentPomodoro (pomodoroNo: number): boolean {
  return pomodoroNo === pomodoroNow.value
}

function removeOptins (): void {
  store.commit('removeOptinPomodoros')
}

function multiMonitorTimePassed (): number {
  const timeNow = Misc.getTimePassed()

  if (displayCount.value <= 1) { return -1 }

  const start = Math.max(blockStart.value, multiMonitorStart.value)
  if (start === -1) { return -1 }

  return timeNow - start
}

async function runMonitorLoop (): Promise<void> {
  while (!destroyed) {
    if (!killMultiMonitor.value || displayCount.value === 1) {
      monitorTimeLeft.value = -1
    } else {
      const timePassed = multiMonitorTimePassed()
      monitorTimeLeft.value = Math.ceil(Math.max(monitorWait - timePassed, 0))
    }

    await Misc.sleepAsync(250)
  }
}

function getTimeLeft (
  pomodoroDurationMins: number,
  breakDurationMins: number,
  isLongbreak: boolean,
  now: Date
): string {
  const pomodoroDuration = pomodoroDurationMins * 60
  const breakDuration = breakDurationMins * 60
  const timeNow = now.getTime()
  const pomodoroNo: number = store.getters.pomodoroNo

  if (isLongbreak !== (pomodoroNo === 3)) {
    return `${breakDurationMins}m`
  }

  const pomodoroStart: number = store.getters.pomodoroStart
  const breakStart = pomodoroStart + pomodoroDuration * 1000
  const secondsLeft = Misc.getSecondsLeft(breakStart, breakDuration, timeNow)

  const mins = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60
  return `${mins}m${secs}s / ${breakDurationMins}m`
}

async function resetPomodoros (): Promise<void> {
  store.commit('resetPomodoros')
}

async function startPomodoro (): Promise<void> {
  loading.value = true
  await Misc.sleepAsync(300)

  if (alarmOn.value) {
    alarmOn.value = false
  } else if (!pomodoroTitleValid.value) {
    toast.open({
      message: 'Pomodoro requires 10-word explanation',
      type: 'is-danger'
    })
  } else {
    await store.dispatch('startPomodoro', pomodoroTitle.value)
  }

  loading.value = false
}

function timeSinceStart (): number {
  return (Date.now() - (store.getters.firstOpened as Date).getTime()) / 1000
}

function clickAllow (): void {
  lastUpdate.value = Misc.getTimePassed()

  if (state.value === BLOCK_STATES.blocked) {
    setBlockState(BLOCK_STATES.waiting)
  } else if (state.value === BLOCK_STATES.waited) {
    setBlockState(BLOCK_STATES.allowing)
  } else {
    throw new Error(`INVALID STATE ${state.value}`)
  }
}

function lockScreen (): void {
  if (LIVE === false) {
    return
  }

  if (PLATFORM === 'win32') {
    exec('rundll32.exe user32.dll,LockWorkStation')
  } else {
    exec('gnome-screensaver-command --lock')
  }
}

async function removeTasks (): Promise<void> {
  loading.value = true

  for (const task of blockedTasks.value) {
    try {
      await PS.kill(task.pid)
    } catch (err) {
      console.log('KILL FAILED', err)
    }
  }

  await store.dispatch('updater')
  loading.value = false
}

function setBlockState (nextState: BlockState): void {
  assert(BLOCK_STATES.includes(nextState))

  if (nextState === BLOCK_STATES.blocked) {
    blockStart.value = Misc.getTimePassed()
  } else if (nextState === BLOCK_STATES.unblocked) {
    blockStart.value = -1
  }

  state.value = nextState
}

onMounted(async () => {
  let fullscreen = false
  let taskData: [number, Task[]] = [0, []]

  // the leading semicolon keeps ASI from gluing this call onto the line above
  ;(async () => {
    while (!destroyed) {
      const buildUpAllowance = !(
        state.value === BLOCK_STATES.blocked ||
        state.value === BLOCK_STATES.allowing
      )
      taskData = await store.dispatch('checkBlockedTasks', buildUpAllowance)
      taskCheckCounter++
      await Misc.sleepAsync(250)
    }
  })()

  ;(async () => {
    let prevTaskCheckCounter = 0

    while (!destroyed) {
      dateNow.value = new Date()
      const [taskMaxWait, blockedTasksSnapshot] = taskData

      if (prevTaskCheckCounter !== taskCheckCounter) {
        prevTaskCheckCounter = taskCheckCounter
        blockedTasks.value = blockedTasksSnapshot
      }

      const [timeBlocked, timeMaxWait, timeBlocksSnapshot] = await store.dispatch('checkTimeBlocked')
      await Misc.sleepAsync(1)
      isTimeBlocked.value = timeBlocked

      const [activatePrompt, activateBreakNow, maxPomodoroWait, pomodoroSnapshot] =
        await store.dispatch('checkPomodoroBlocked')

      let longestBreak = 0
      let longestDuration = 0
      for (const pomodoro of pomodoroSnapshot as PomodoroRule[]) {
        longestBreak = Math.max(longestBreak, pomodoro.longBreak)
        longestDuration = Math.max(longestDuration, pomodoro.duration)
      }

      longestPomodoroBreak.value = longestBreak
      longestPomodoroDuration.value = longestDuration
      blockingPomodoros.value = pomodoroSnapshot

      if (!activateBreak.value && activateBreakNow) {
        // a pomodoro break just started, lock the screen
        lockScreen()
      }

      activateBreak.value = activateBreakNow
      store.commit('updateLastTime', true)

      if (activatePrompt !== pomodoroPromptActivated.value) {
        pomodoroPromptActivated.value = activatePrompt

        if (activatePrompt === true) {
          pomodoroTitle.value = ''
          if (pomodoroSnapshot.length > 0) {
            alarmOn.value = true
            electronWindow.webContents.focus()
            electronWindow.focus()
          }
        } else {
          electronWindow.webContents.focus()
          electronWindow.focus()
          alarmOn.value = false
        }
      }

      await Misc.sleepAsync(1)

      if (alarmOn.value) {
        const scale: number = store.getters.audioLevel / 100

        if (!audio.playing()) {
          audioStart.value = Misc.getTimePassed()
          audio.volume(scale)
          audio.play()
        } else {
          const timeNow = Misc.getTimePassed()
          const timePassed = Math.max(timeNow - (audioStart.value ?? timeNow), 0)
          const fade = Math.min(1, 8 / timePassed)
          audio.volume(scale * fade)
        }
      } else {
        audio.pause()
      }

      await Misc.sleepAsync(1)
      timeBlocks.value = timeBlocksSnapshot
      maxWait.value = Math.max(taskMaxWait, timeMaxWait, maxPomodoroWait)

      if (!needsBlocking.value) {
        setBlockState(BLOCK_STATES.unblocked)
      }

      if (state.value === BLOCK_STATES.unblocked) {
        fullscreen = false
        electronWindow.setAlwaysOnTop(false)
        electronWindow.setFullScreen(false)
        drainMultiplier.value = 1
        timeWaited.value = 0
        lastUpdate.value = -1

        if (needsBlocking.value) {
          setBlockState(BLOCK_STATES.blocked)
        }
      } else if (state.value === BLOCK_STATES.allowing) {
        fullscreen = false
        electronWindow.setAlwaysOnTop(false)
        electronWindow.setFullScreen(false)
      } else {
        if (fullscreen === false) {
          fullscreen = true
          electronWindow.minimize()
          electronWindow.focus()
        }

        if (LIVE) {
          electronWindow.setAlwaysOnTop(true)
          electronWindow.setFullScreen(true)
          electronWindow.webContents.focus()
          electronWindow.focus()
        }
      }

      await Misc.sleepAsync(1)

      if (lastUpdate.value !== -1) {
        const wait = Misc.getTimePassed() - lastUpdate.value
        lastUpdate.value = Misc.getTimePassed()

        if (state.value === BLOCK_STATES.waiting) {
          timeWaited.value += wait * WAIT_DISCOUNT
          if (timeWaited.value >= maxWait.value) {
            lastUpdate.value = -1
            setBlockState(BLOCK_STATES.waited)
          }
        } else if (state.value === BLOCK_STATES.allowing) {
          timeWaited.value -= wait * drainMultiplier.value
          if (timeWaited.value < 0) {
            lastUpdate.value = -1
            setBlockState(BLOCK_STATES.blocked)
            drainMultiplier.value *= 1.2
          }
        }
      }

      await Misc.sleepAsync(1)

      const displays = remote.screen.getAllDisplays()
      const displayTotal = displays.length

      if (displayTotal !== displayCount.value) {
        displayCount.value = displayTotal

        if (displayTotal === 1) {
          multiMonitorStart.value = -1
        } else {
          multiMonitorStart.value = Misc.getTimePassed()
        }
      }

      await Misc.sleepAsync(1)

      if (monitorTimeLeft.value === 0) {
        await removeTasks()
      }

      emit('on-state', state.value)
      emit('block-progress', progress.value)
      electronWindow.setMenuBarVisibility(true)
      await Misc.sleepAsync(250)
    }
  })()

  void runMonitorLoop()
})

onBeforeUnmount(() => {
  destroyed = true
  audio.pause()
})

void props
</script>

<style lang="scss" scoped>
@import "~bulma";
@import "@/assets/scss/vars.scss";

.invisible {
  display: none
}

.block-table {
  width: 20rem;
  margin-left: auto;
  margin-right: auto;
  padding-top: 1rem;
}

div#wrapper {
  margin: auto;
  display: flex;
  justify-content: center;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  background-color: white;

  position: absolute;
  z-index: 200;
  background-color: white;
  opacity: 0.95;

  & div#PomodoroTracker {
    width: 70%;
    margin-left: auto;
    margin-right: auto;
    margin-top: 1.2rem;
    height: 0.3rem;
    // background: red;
    flex-direction: row;
    justify-content: space-between;
    margin-bottom: 2rem;
    display: flex;

    & div.pomodoro-bar {
      background: $light-blue;
      flex-grow: 1;
      width: auto;
      margin-right: 0.5rem;

      &.off {
        background: #b6b6b6;
      }
      &.current {
        background: $primary;
      }
      &:last-child {
        margin-right: 0px;
      }
    }
  }

  & div#blockedPomodoros {
    & p.pomodoro-reason {
      margin-left: auto;
      margin-right: auto;
    }

    & .pomodoro-reason {
      max-width: 40rem;
      word-break: break-all;
    }

    & textarea#pomodoro-title {
      outline: none;
      border: 2px solid #dcdfe6;
      padding: 1rem;
      font-family: 'Abel';
      font-size: 1.2rem;
      resize: none;
      width: 30rem;
    }

    & button#remove-optins {
      font-family: "Staatliches";
      margin-left: auto;
      margin-right: auto;
      width: calc(100% - 0.5rem);
      display: flex;
      /* padding-left: 3rem; */
    }
  }

  & section.buttons {
    & button {
      font-family: "Staatliches";
      font-size: 1.25rem;
    }
  }

  & h2#title {
    font-family: "Staatliches";
    margin-top: 2rem;
    margin-bottom: 1rem;
    font-size: 5rem;
    flex-shrink: 0;
  }

  & h2#auto-close {
    font-family: "Staatliches";
    margin-bottom: 2rem;
    font-size: 2rem;
    flex-shrink: 0;
    overflow: hidden;
    white-space: nowrap;
    width: fit-content;
    height: fit-content;

    &.invisible {
      display: none
    }
  }

  &.hidden {
    display: none !important
  }

  & div#content {
    height: 100%;
    width: fit-content;
    margin: auto;
    display: flex;
    flex-direction: column;
    align-items: center;

    & div#blockedTasks {
      margin-bottom: 2rem;
    }
  }
}

img#mainImage {
  width: 20rem;
  height: 20rem;
  padding: 2rem;
  flex-shrink: 1;
}
</style>
