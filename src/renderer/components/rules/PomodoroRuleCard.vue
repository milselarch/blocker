<template>
  <div class="names" :class="{ active: ruledata === activerule }">
    <p>
      <span id="duration">{{ duration }}</span>
      <span id="time-left">{{ timeLeftMsg }}</span>
      <button
        @click="start" id="start"
        :class="{ disabled }"
      >start</button>
    </p>
    <p class="break-times">
      <span>{{ shortBreak }}m × 3</span>
      <span>{{ longBreak }}m</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import Misc from '@/misc'
import type PomodoroRule from './PomodoroRule'

const props = defineProps<{
  ruledata: PomodoroRule
  activerule: PomodoroRule | null
}>()

const store = useStore()
const timeLeftMsg = ref('')
let destroyed = false

const duration = computed(() => `${props.ruledata.duration}min`)
const shortBreak = computed(() => `${props.ruledata.shortBreak}`)
const longBreak = computed(() => `${props.ruledata.longBreak}`)

const disabled = computed(() => {
  const ID = props.ruledata.getID()
  return !props.ruledata.optIn || (
    Object.prototype.hasOwnProperty.call(store.getters.getOptIns, ID)
  )
})

function start (): void {
  store.commit('addOptInPomodoro', props.ruledata)
}

function getTimeLeft (): void {
  const pomodoroStart: number = store.getters.pomodoroStart
  const secondsLeft = props.ruledata.secondsLeft(pomodoroStart, props.ruledata.duration * 60)
  const mins = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60
  timeLeftMsg.value = `${mins}m${secs}s`
}

onMounted(async () => {
  while (!destroyed) {
    getTimeLeft()
    await Misc.sleepAsync(250)
  }
})

onBeforeUnmount(() => { destroyed = true })
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.names {
  width: 10rem;
  border: 2px solid #dcdfe6;
  padding: 0.3rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;

  & p {
    & span#duration {
      font-family: 'Staatliches';
      color: #666;
    }
    & span#time-left {
      float: right;
      color: $light-blue;
      margin-right: 0.5rem;
    }

    & button#start {
      border: 0;
      cursor: pointer;
      outline: none;
      color: $warning;
      background-color: white;
      font-family: 'Staatliches';
      
      &:hover {
        color: $danger;
        background-color: white;
      }
    }
  }

  &:hover {
    cursor: pointer;
    border: 2px solid $twitter;
  }
  &:active {
    cursor: pointer;
    border: 2px solid $primary;
  }

  &.active {
    border: 2px solid $twitter;
    &:hover { border: 2px solid $primary; }
    &:active { border: 2px solid $selected-hover; }
  }
}

p.break-times {
  & span:nth-child(2) {
    float: right;
    margin-right: 0.5rem;
  }
}

</style>
