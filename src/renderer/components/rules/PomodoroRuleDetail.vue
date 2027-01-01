<template>
  <div class="task-edit">
    <input
      id="Duration"
      class="num-input"
      v-model="duration"
      :class="{ invalid: !isValidInt(duration) }"
    />
    <p class="header" id="duration-label">Pomodoro duration (min)</p>

    <input
      id="Short Break Duration"
      class="num-input"
      v-model="shortBreak"
      :class="{ invalid: !isValidInt(shortBreak) }"
    />
    <p class="header" id="duration-label">Short break duration (min)</p>

    <input
      id="Long Break Duration"
      class="num-input"
      v-model="longBreak"
      :class="{ invalid: !isValidInt(longBreak) }"
    />
    <p class="header" id="duration-label">Long break duration (min)</p>

    <input
      id="duration"
      class="num-input"
      v-model="blockDuration"
      :class="{ invalid: !isValidInt(blockDuration) }"
    />
    <p class="header" id="duration-label">Block duration (sec)</p>

    <CheckboxInput
      id="usage-checkbox"
      v-model="optIn"
      type="is-info"
      @update:model-value="onOptInChange"
    >
      <span class="label">Make Pomodoros opt-in</span>
    </CheckboxInput>

    <p class="header" id="pomodoro-title">{{ pomodoroTitle }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useStore } from 'vuex'
import CheckboxInput from '@/components/ui/CheckboxInput.vue'
import PomodoroRule from './PomodoroRule'

const props = withDefaults(defineProps<{
  rule: PomodoroRule | null
  baseSavable?: boolean
}>(), {
  baseSavable: false
})

const emit = defineEmits<{
  (event: 'savableUpdate', ruleSavable: boolean, ruleValid: boolean): void
}>()

const store = useStore()

const duration = ref<number | string>(25)
const shortBreak = ref<number | string>(6)
const longBreak = ref<number | string>(15)
const blockDuration = ref<number | string>(300)
const optIn = ref(false)
const ruleValid = ref(false)
const ruleSavable = ref(false)

let currentRule: PomodoroRule | null = null

const pomodoroTitle = computed(() => store.getters.pomodoroTitle)
const savable = computed(() => ruleSavable.value || props.baseSavable)

function isValidInt (value: number | string): boolean {
  return String(value).match(/^[0-9]+$/) !== null
}

function onOptInChange (): void {
  updateSavable()
}

function loadRule (rule: PomodoroRule | null): void {
  if (rule === null) { return }

  optIn.value = rule.optIn
  duration.value = rule.duration
  shortBreak.value = rule.shortBreak
  longBreak.value = rule.longBreak
  currentRule = rule
}

async function saveRule (): Promise<void> {
  if (currentRule === null) { return }

  currentRule.setOptIn(optIn.value)
  currentRule.setDuration(parseInt(String(duration.value), 10))
  currentRule.setShortBreak(parseInt(String(shortBreak.value), 10))
  currentRule.setLongBreak(parseInt(String(longBreak.value), 10))
  currentRule.setBlockDuration(parseInt(String(blockDuration.value), 10))
  updateSavable()
}

function updateSavable (): void {
  if (currentRule === null) { return }

  const hasChanged = currentRule.hasChanged({
    optIn: optIn.value,
    duration: parseInt(String(duration.value), 10),
    shortBreak: parseInt(String(shortBreak.value), 10),
    longBreak: parseInt(String(longBreak.value), 10),
    blockDuration: parseInt(String(blockDuration.value), 10)
  })

  ruleValid.value = (
    isValidInt(duration.value) &&
    isValidInt(shortBreak.value) &&
    isValidInt(longBreak.value) &&
    isValidInt(blockDuration.value)
  )

  ruleSavable.value = hasChanged && ruleValid.value
  emit('savableUpdate', ruleSavable.value, ruleValid.value)
}

watch(() => props.rule, (rule) => {
  loadRule(rule)
  updateSavable()
})

watch([duration, shortBreak, longBreak, blockDuration, optIn], () => updateSavable())

onMounted(() => {
  loadRule(props.rule)
  updateSavable()
})

defineExpose({ saveRule, savable })
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

#pomodoro-title {
  margin-top: 2rem;
  font-size: 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;  /* number of lines to show */
}

div.rule-detail {
  width: 17rem;
  max-width: 17rem;
}

div.task-edit {
  & input.num-input {
    border-radius: 0px;
    margin-top: 0rem;
    border: 0px;
    border-bottom: 2px solid #dcdfe6;
    font-size: 1rem;
    font-family: 'Abel';
    padding: 0.2rem;
    width: 100%;

    &:focus, &:focus, &:focus{
      outline: none;
    }

    &.invalid {
      border-bottom: 2px solid $warning;
    }
  }
}

#usage-checkbox {
  margin-right: auto;
  margin-top: 1.2rem;
  margin-left: 0.3rem;
  display: flex;
  justify-content: left;

  & .label {
    color: #555;
    margin-top: auto;
    margin-bottom: auto;
    margin-right: auto;
    display: flex;

    font-family: "Abel";
    font-size: 1rem;
  }
}

#start-button {
  margin-left: 0.3rem;
  margin-top: 0.2rem;
  font-family: "Staatliches";
  font-size: 1rem;

  & p#text {
    font-family: "Staatliches";
    font-size: 1rem;
  }
}

p.header {
  margin-left: 0.2rem;
}

@keyframes unlocking {
  0% {
    color: $twitter;
  }
  50% {
    color: $primary;
  }
  100% {
    color: $twitter;
  }
}

div.detail-icons {
  border-bottom: 2px solid grey;

  display: flex;
  padding-left: 0rem;
  padding-right: 0rem;
  margin-bottom: 1rem;
  flex-direction: row;
  align-items: center;

  & .icon {
    &.rule-icon {
      &.muted {
        color: #dcdfe6;
      }
    }

    &.save-icon {
      &:not(.savable) {
        color: #dcdfe6;
      }
      &.savable {
        cursor: pointer;
        &:hover { color: $twitter; }
        &:active { color: $primary; }
      }
    }

    &.delete-icon {
      cursor: pointer;

      &:not(.deletable) {
        color: $disabled;
      }
      &.deletable {
        &:hover { color: $delete-hover; }
        &:active { color: $delete-active; }
      }
    }

    &.lock {
      cursor: pointer;
      &.unlocking {
        animation-name: unlocking;
        animation-duration: 1s;
        animation-iteration-count: infinite;
      }

      &:hover { color: $light-blue; }
      &:active { color: $primary; }
    }

    &:not(:last-child) {
      margin-right: 0.4rem;
    }
    &.large {
      width: 1.3rem;
    }
  }

  div#padding {
    width: -webkit-fill-available;
  };
}
</style>
