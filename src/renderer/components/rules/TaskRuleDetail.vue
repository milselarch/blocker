<template>
  <div class="task-edit">
    <EditInlineMode
      id="program"
      title="Program"
      v-model="name"
      :mode="nameMode"
      @mode-change="changeNameMode"
    />
    <EditInlineMode
      id="title"
      title="Window Title"
      v-model="programName"
      :mode="programMode"
      @mode-change="changeProgramMode"
    />

    <input
      id="duration"
      class="text-input"
      v-model="blockDuration"
      :class="{ invalid: inputInvalid }"
    />
    <p id="duration-label">Block duration (seconds)</p>

    <div class="allowance-wrapper">
      <input
        id="max-allowance-input"
        class="text-input"
        :disabled="!enableAllowance"
        v-model="maxAllowance"
        :class="{ invalid: maxInvalid, enabled: enableAllowance }"
      />
      <p class="input-label">Max cummulative allowance (seconds)</p>

      <input
        id="allowance-input"
        class="text-input"
        :disabled="!enableAllowance"
        v-model="dailyAllowance"
        :class="{ invalid: dailyInvalid, enabled: enableAllowance }"
      />
      <p class="input-label">Daily allowance (seconds)</p>
    </div>

    <CheckboxButton
      id="usage-checkbox"
      v-model="trackActiveUsage"
      type="is-info"
      :disabled="!enableAllowance"
      @update:model-value="changeCheckbox"
    >
      <span :class="{ selected: trackActive }" class="label">
        Only track active usage
      </span>
    </CheckboxButton>

    <ProgressBar id="progress" :value="progressPercentage" size="is-medium" show-value>
      <span>{{ progressMessage }}</span>
    </ProgressBar>

    <div class="toggle-allowance">
      <SwitchToggle
        id="switch"
        v-model="enableAllowance"
        @update:model-value="onEnableAllowanceChange"
      >
        <p id="allowance-status" :class="{ enabled: enableAllowance }">
          {{ allowanceStatus }}
        </p>
      </SwitchToggle>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useStore } from 'vuex'
import Misc from '@/misc'
import CheckboxButton from '@/components/ui/CheckboxButton.vue'
import ProgressBar from '@/components/ui/ProgressBar.vue'
import SwitchToggle from '@/components/ui/SwitchToggle.vue'
import EditInlineMode from './EditInlineMode.vue'
import TaskRule from './TaskRule'
import type { PatternType } from './TaskRule'

const props = withDefaults(defineProps<{
  rule: TaskRule | null
  baseSavable?: boolean
}>(), {
  baseSavable: false
})

const emit = defineEmits<{
  (event: 'savableUpdate', ruleSavable: boolean, ruleValid: boolean): void
}>()

const store = useStore()

const name = ref('')
const nameMode = ref<PatternType>('text')
const programName = ref('')
const programMode = ref<PatternType>('text')
const blockDuration = ref<number | string>(300)
const trackActiveUsage = ref(false)
const dailyAllowance = ref<number | string>(1800)
const maxAllowance = ref<number | string>(3600)
const enableAllowance = ref(false)
const allowanceLeft = ref(0)
const ruleValid = ref(false)
const ruleSavable = ref(false)

let destroyed = false
// shallowRef (not a plain `let`): the progress computeds below read it and
// must re-evaluate once the rule arrives.
const currentRule = shallowRef<TaskRule | null>(null)

const trackActive = computed(() => trackActiveUsage.value)

const savable = computed(() => ruleSavable.value || props.baseSavable)

const inputInvalid = computed(() => !validDuration(blockDuration.value))
const allowanceInvalid = computed(() => Number(dailyAllowance.value) > Number(maxAllowance.value))
const dailyInvalid = computed(() => (
  !validDuration(dailyAllowance.value) ||
  Number(dailyAllowance.value) <= 0 ||
  allowanceInvalid.value
))
const maxInvalid = computed(() => (
  !validDuration(maxAllowance.value) ||
  Number(maxAllowance.value) <= 0 ||
  allowanceInvalid.value
))

const nameInputValid = computed(() => inputValid(name.value, nameMode.value))
const programInputValid = computed(() => inputValid(programName.value, programMode.value))

const progressPercentage = computed(() => {
  const rule = currentRule.value
  if (rule === null) { return 0 }
  return (100 * allowanceLeft.value) / rule.maxAllowance
})

const progressMessage = computed(() => {
  const rule = currentRule.value
  if (rule === null) { return 'loading...' }
  return `${Number.parseInt(String(allowanceLeft.value))} / ${rule.maxAllowance}`
})

const allowanceStatus = computed(() => (
  enableAllowance.value ? 'Allowance enabled' : 'Allowance disabled'
))

function validDuration (value: number | string | undefined): boolean {
  const target = value === undefined ? blockDuration.value : value
  return String(target).match(/^[0-9]+$/) !== null
}

function inputValid (value: string, mode: PatternType): boolean {
  if (mode !== 'regex') { return true }

  try {
    // eslint-disable-next-line no-new
    new RegExp(value)
    return true
  } catch (err) {
    if ((err as Error).name !== 'SyntaxError') { throw err }
    return false
  }
}

function changeCheckbox (): void {
  updateSavable()
}

function changeNameMode (mode: string): void {
  nameMode.value = mode as PatternType
  updateSavable()
}

function changeProgramMode (mode: string): void {
  programMode.value = mode as PatternType
  updateSavable()
}

function onEnableAllowanceChange (value: boolean): void {
  enableAllowance.value = value
  if (!value) { trackActiveUsage.value = false }
  updateSavable()
}

function loadRule (rule: TaskRule | null): void {
  if (rule === null) { return }

  name.value = rule.name
  nameMode.value = rule.nameType
  programName.value = rule.programName
  programMode.value = rule.programType
  blockDuration.value = rule.blockDuration
  trackActiveUsage.value = rule.onlyActiveUsage
  dailyAllowance.value = rule.dailyAllowance
  maxAllowance.value = rule.maxAllowance
  enableAllowance.value = rule.enableAllowance
  currentRule.value = rule
}

async function saveRule (): Promise<void> {
  const rule = currentRule.value
  if (rule === null) { return }

  const changedAllowance = rule.hasChanged({
    dailyAllowance: Number(dailyAllowance.value),
    enableAllowance: enableAllowance.value,
    maxAllowance: Number(maxAllowance.value)
  })

  // the allowance has to be compared BEFORE it is overwritten, otherwise
  // hasChanged() is always false
  rule.setName(name.value, nameMode.value)
  rule.setProgram(programName.value, programMode.value)
  rule.setBlockDuration(Number(blockDuration.value))

  rule.setOnlyActiveUsage(trackActive.value)
  rule.setEnableAllowance(enableAllowance.value)
  rule.setDailyAllowance(parseInt(String(dailyAllowance.value), 10))
  rule.setMaxAllowance(parseInt(String(maxAllowance.value), 10))
  updateSavable()

  if (changedAllowance || !rule.saved) {
    store.commit('resetAllowance', rule)
  }
}

function updateSavable (): void {
  const rule = currentRule.value
  let hasChanged = false

  if (rule instanceof TaskRule) {
    hasChanged = rule.hasChanged({
      name: name.value,
      nameType: nameMode.value,
      programName: programName.value,
      programType: programMode.value,
      blockDuration: Number.parseInt(String(blockDuration.value), 10),

      onlyActiveUsage: trackActive.value,
      enableAllowance: enableAllowance.value,
      dailyAllowance: Number.parseInt(String(dailyAllowance.value), 10),
      maxAllowance: Number.parseInt(String(maxAllowance.value), 10)
    })
  }

  ruleValid.value = (
    validDuration(blockDuration.value) &&
    nameInputValid.value &&
    programInputValid.value
  )

  ruleSavable.value = hasChanged && ruleValid.value
  emit('savableUpdate', ruleSavable.value, ruleValid.value)
}

watch(() => props.rule, (rule) => {
  loadRule(rule)
  updateSavable()
})

watch([name, programName, blockDuration, enableAllowance, dailyAllowance, maxAllowance], () => {
  updateSavable()
})

onMounted(async () => {
  loadRule(props.rule)

  while (!destroyed) {
    const rule = currentRule.value
    if (rule !== null) {
      allowanceLeft.value = store.getters.getAllowanceLeft(rule.getID())
    }
    await Misc.sleepAsync(250)
  }
})

onBeforeUnmount(() => { destroyed = true })

defineExpose({ saveRule, savable })
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.rule-detail {
  width: 17rem;
  max-width: 17rem;
}

input.text-input {
  border-radius: 0px;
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

p.input-label {
  margin-left: 0.2rem;
}

div.toggle-allowance {
  margin-left: auto;
  margin-right: auto;
  margin-top: 0rem;
  width: fit-content;

  & p#allowance-status {
    font-family: "Staatliches";

    &:not(.enabled) {
      color: #AAA;
    }
  }
}

#progress {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;

  & span {
    font-family: "Inconsolata";
    display: table-cell;
  }
}

div.allowance-wrapper {
  margin-top: 0rem;
}

#usage-checkbox {
  font-family: "Inconsolata";
  font-size: 1rem;
  margin-left: auto;
  margin-right: auto;
  margin-top: 1rem;
  display: flex;
  justify-content: center;

  & .label {
    color: #555;
    margin-top: auto;
    margin-bottom: auto;
    margin-left: auto;
    margin-right: auto;
    display: flex;

    &.selected {
      color: white;
    }
  }
}

div.task-edit {
  & #program {
    margin-bottom: 0.3rem;
  }

  & p#duration-label {
    margin-left: 0.2rem;
  }

  & #duration {
    margin-top: 1rem !important;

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
