<template>
  <div id="rules-view">
    <LoadingOverlay :active="loading" />

    <RuleDetail
      class="detail"
      :rule="activerule"
      @delete-rule="deleteRule"
    />

    <div class="divider">
      <div class="progress-fill" :style="{ 'flex-basis': (100 * progress) + '%' }"></div>
    </div>

    <div id="rule-cards">
      <RuleCard
        v-for="(ruleChunk, index) in rules"
        :key="index"
        :ruledata="ruleChunk"
        @select-rule="selectRule"
        :activerule="activerule"
        class="rule-card"
      />

      <DropdownMenu id="options" ref="dropdown">
        <template #trigger>
          <button class="button is-primary" id="add-button">➕</button>
        </template>

        <a
          v-for="option in RULE_OPTIONS"
          :key="option.type"
          role="listitem"
          tabindex="0"
          class="dropdown-item dropdown-option"
          @click="addRule(option.type)"
        >
          {{ option.label }}
        </a>
      </DropdownMenu>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import Misc from '@/misc'
import DropdownMenu from '@/components/ui/DropdownMenu.vue'
import LoadingOverlay from '@/components/ui/LoadingOverlay.vue'
import RuleCard from './rules/RuleCard.vue'
import RuleDetail from './rules/RuleDetail.vue'
import PomodoroRule from './rules/PomodoroRule'
import RemoteRule from './rules/RemoteRule'
import TaskRule from './rules/TaskRule'
import TimeRule from './rules/TimeRule'
import type BaseRule from './rules/BaseRule'

const OS = require('os')

const store = useStore()

const RULE_OPTIONS = [
  { type: TaskRule.RULE_TYPE, label: 'Block Program' },
  { type: TimeRule.RULE_TYPE, label: 'Time-of-day access' },
  { type: PomodoroRule.RULE_TYPE, label: 'Pomodoro' },
  { type: RemoteRule.RULE_TYPE, label: 'Remote allowance' }
]

const rules = ref<BaseRule[]>([])
const activerule = ref<BaseRule | null>(null)
const loading = ref(false)
const unlockWaits = ref<Record<string, number>>({})
let destroyed = false

const progress = computed(() => {
  if (activerule.value === null) { return 0 }

  const waits = unlockWaits.value
  for (const unlockID in waits) {
    if (activerule.value.ID === unlockID) {
      return Math.min(waits[unlockID] / activerule.value.lockTime, 1)
    }
  }

  return 0
})

async function addRule (ruleType: string): Promise<void> {
  loading.value = true

  let newRule: BaseRule
  if (ruleType === TaskRule.RULE_TYPE) {
    newRule = new TaskRule({
      name: 'test-name',
      programName: 'test-program',
      platform: OS.platform()
    })
  } else if (ruleType === TimeRule.RULE_TYPE) {
    newRule = new TimeRule({})
  } else if (ruleType === PomodoroRule.RULE_TYPE) {
    newRule = new PomodoroRule({})
  } else if (ruleType === RemoteRule.RULE_TYPE) {
    newRule = new RemoteRule({
      name: 'test-name',
      programName: 'test-program'
    })
  } else {
    throw new Error(`RULE TYPE UNKNOWN ${ruleType}`)
  }

  await store.dispatch('addNewRule', newRule)
  await Misc.sleepAsync(100)
  loadRules()
  loading.value = false
}

function selectRule (rule: BaseRule): void {
  activerule.value = rule
}

async function deleteRule (rule: BaseRule): Promise<void> {
  loading.value = true
  await store.dispatch('deleteRule', rule)
  await Misc.sleepAsync(100)
  loadRules()
  activerule.value = null
  loading.value = false
}

function loadRules (): void {
  rules.value = store.getters.rules

  for (const rule of rules.value) {
    if (!rule.saved) {
      activerule.value = rule
      break
    }
  }

  if (activerule.value === null && rules.value.length > 0) {
    activerule.value = rules.value[0]
  }
}

onMounted(async () => {
  loadRules()

  while (!destroyed) {
    unlockWaits.value = store.getters.unlockWaits
    await Misc.sleepAsync(200)
  }
})

onBeforeUnmount(() => { destroyed = true })
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.divider {
  display: flex;
  justify-content: space-between;
  flex-direction: column-reverse;

  & div.progress-fill {
    color: red;
    background-color: #58B7FF;
  }
  & div.progress-background {
    flex-basis: auto;
    background-color: #DDD;
    flex-grow: 1;
  }
}

div#rules-view {
  /* min-height: max-content; */
  flex: auto;
  display: grid;
  grid-template-columns: 18rem 1px 1fr;
  grid-template-rows: 100%;
  grid-column-gap: 2.5rem;

  & div#detail {
    width: 15rem;
  }

  & div.divider {
    height: auto;
    width: 2px;
    margin-left: auto;
    background:#dcdfe6;
  }

  & div#rule-cards {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: flex-start;
    align-content: flex-start;
    align-items: flex-start;

    & .rule-card {
      margin: 0.2rem;
    }
  }

  & #options {
    & button#add-button {
      cursor: pointer;
      margin: 0.2rem;
      border-radius: 0;
      padding-left: 0.6rem;
      padding-right: 0.6rem;
      outline: none;
      background: transparent;
      border: 2px solid #dcdfe6;
      font-family: 'Staatliches';
      color: #555;
      font-size: 1rem;

      &:hover {
        border: 2px solid $light-blue;
        color: $light-blue;
      }
      &:active {
        border: 2px solid $primary; 
        color: $primary;
      }
      &:focus {
        outline: none;
        border: 2px solid $primary; 
        color: $primary !important;
      }
    }

    & .dropdown-option {
      font-size: 1rem !important;
    }
  }
}
</style>
