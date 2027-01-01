<template>
  <div class="time-edit">
    <input
      id="duration"
      v-model="startWait"
      :class="{ invalid: !startWaitValid }"
    />
    <p id="duration-label">Start wait duration (seconds)</p>

    <input
      id="duration"
      v-model="blockDuration"
      :class="{ invalid: !blockDurationValid }"
    />
    <p id="duration-label">Block duration (seconds)</p>

    <div class="time-range columns">
      <div id="left-timepicker" class="timepicker column">
        <div class="field">
          <label class="label">Start Time</label>
          <TimePicker v-model="startTime" />
        </div>
      </div>
      <div id="right-timepicker" class="timepicker column">
        <div class="field">
          <label class="label">End Time</label>
          <TimePicker v-model="endTime" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import moment from 'moment'
import TimePicker from '@/components/ui/TimePicker.vue'
import TimeRule from './TimeRule'

const props = withDefaults(defineProps<{
  rule: TimeRule | null
  baseSavable?: boolean
}>(), {
  baseSavable: false
})

const emit = defineEmits<{
  (event: 'savableUpdate', ruleSavable: boolean, ruleValid: boolean): void
}>()

const startWait = ref<number | string>(0)
const blockDuration = ref<number | string>(300)
const startTime = ref(moment('22:00', 'HH:mm').toDate())
const endTime = ref(moment('06:00', 'HH:mm').toDate())
const ruleValid = ref(false)
const ruleSavable = ref(false)

let currentRule: TimeRule | null = null

const savable = computed(() => ruleSavable.value || props.baseSavable)
const startWaitValid = computed(() => validDuration(startWait.value))
const blockDurationValid = computed(() => validDuration(blockDuration.value))

function validDuration (value: number | string): boolean {
  return String(value).match(/^[0-9]+$/) !== null
}

function loadRule (rule: TimeRule | null): void {
  if (rule === null) { return }

  startTime.value = rule.getStartTime(true) as Date
  endTime.value = rule.getEndTime(true) as Date
  startWait.value = rule.startWait
  blockDuration.value = rule.blockDuration
  currentRule = rule
}

async function saveRule (): Promise<void> {
  if (currentRule === null) { return }

  currentRule.setStartTime(startTime.value)
  currentRule.setEndTime(endTime.value)
  currentRule.setStartWait(Number(startWait.value))
  currentRule.setBlockDuration(Number(blockDuration.value))
  updateSavable()
}

function updateSavable (): void {
  if (currentRule === null) { return }

  const hasChanged = currentRule.hasChanged({
    endTime: endTime.value,
    startTime: startTime.value,
    startWait: parseInt(String(startWait.value), 10),
    blockDuration: parseInt(String(blockDuration.value), 10)
  })

  ruleValid.value = startWaitValid.value && blockDurationValid.value
  ruleSavable.value = hasChanged && ruleValid.value
  emit('savableUpdate', ruleSavable.value, ruleValid.value)
}

watch(() => props.rule, (rule) => {
  loadRule(rule)
  updateSavable()
})

watch([startTime, endTime, startWait, blockDuration], () => updateSavable())

onMounted(() => {
  loadRule(props.rule)
  updateSavable()
})

defineExpose({ saveRule, savable })
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.rule-detail {
  width: 17rem;
  max-width: 17rem;
}

div.time-range {
  margin-top: 1rem !important;
}

div.time-edit {
  & > div.columns {
    margin: 0px;
    width: 17rem;
    margin-bottom: 0.5rem;
    padding-left: 0.25rem;
    padding-right: 0.25rem;

    & > div.timepicker {
      &#left-timepicker {
        padding: 0px;
        padding-right: 0.75rem;
      }
      &#right-timepicker {
        padding: 0px;
        padding-left: 0.75rem;
      }
    }
  }

  & #program {
    margin-bottom: 0.3rem;
  }

  & p#duration-label {
    margin-left: 0.2rem;
  }

  & #duration {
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
