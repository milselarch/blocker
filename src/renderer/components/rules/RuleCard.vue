<template>
  <div class="wrapper" @click="onClick">
    <div id="status">
      <div class="progress-fill" :style="{ 'flex-basis': (100 * progress) + '%' }"></div>
    </div>

    <component
      :is="cardComponent"
      :ruledata="ruledata"
      :activerule="activerule"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import PomodoroRuleCard from './PomodoroRuleCard.vue'
import RemoteRuleCard from './RemoteRuleCard.vue'
import TaskRuleCard from './TaskRuleCard.vue'
import TimeRuleCard from './TimeRuleCard.vue'
import TaskRule from './TaskRule'
import type BaseRule from './BaseRule'

const props = defineProps<{
  ruledata: BaseRule
  activerule: BaseRule | null
}>()

const emit = defineEmits<{ (event: 'select-rule', rule: BaseRule): void }>()

const store = useStore()

const CARD_COMPONENTS: Record<string, any> = {
  [TaskRule.RULE_TYPE]: TaskRuleCard,
  ['TIME-OF-DAY']: TimeRuleCard,
  ['POMODORO']: PomodoroRuleCard,
  ['REMOTE']: RemoteRuleCard
}

const cardComponent = computed(() => {
  const ruleType = (props.ruledata.constructor as typeof TaskRule).RULE_TYPE
  const component = CARD_COMPONENTS[ruleType]

  if (!component) {
    throw new Error(`RULE TYPE UNKNOWN ${ruleType}`)
  }

  return component
})

const progress = computed(() => {
  const unlockWaits: Record<string, number> = store.getters.unlockWaits
  if (Object.prototype.hasOwnProperty.call(unlockWaits, props.ruledata.ID)) {
    return unlockWaits[props.ruledata.ID] / props.ruledata.lockTime
  }

  return 0
})

function onClick (): void {
  emit('select-rule', props.ruledata)
}
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.wrapper {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  
  & div#status {
    width: 4px;
    background-color:#dcdfe6;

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
}

</style>
