<template>
  <div class="rule-detail">
    <LoadingOverlay :active="loading" />

    <div class="detail-icons">
      <font-awesome-icon
        :key="iconName"
        :icon="iconName"
        class="rule-icon large icon alt"
        :class="{ muted: !saved }"
      />
      <div id="padding"></div>

      <font-awesome-icon
        @click="unlock"
        icon="lock"
        class="lock lock-close icon alt"
        :class="{ disabled: !locked, unlocking, invisible: hideLock }"
      />
      <font-awesome-icon
        @click="lock"
        icon="lock-open"
        class="lock lock-open icon alt"
        :class="{ disabled: locked }"
      />

      <font-awesome-icon
        icon="trash"
        class="delete-icon icon alt"
        @click="deleteRule"
        :class="{ deletable: !isLocked }"
      />

      <font-awesome-icon
        icon="save"
        class="icon save-icon alt"
        @click="saveRule"
        :class="{ savable }"
      />
    </div>

    <div id="rule-content">
      <div :class="{ on: isLocked }" id="lock-cover"></div>
      <component
        :is="contentComponent"
        v-if="contentComponent !== null"
        :rule="rule"
        :base-savable="baseSavable"
        @savable-update="onSavableUpdate"
        ref="contentDetail"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useStore } from 'vuex'
import Misc from '@/misc'
import assert from '@/assert'
import LoadingOverlay from '@/components/ui/LoadingOverlay.vue'
import PomodoroRuleDetail from './PomodoroRuleDetail.vue'
import RemoteRuleDetail from './RemoteRuleDetail.vue'
import TaskRuleDetail from './TaskRuleDetail.vue'
import TimeRuleDetail from './TimeRuleDetail.vue'
import TaskRule from './TaskRule'
import type BaseRule from './BaseRule'

const props = defineProps<{ rule: BaseRule | null }>()

const emit = defineEmits<{ (event: 'delete-rule', rule: BaseRule): void }>()

const store = useStore()

const loading = ref(false)
const locked = ref(true)
const unlocking = ref(false)
const baseSavable = ref(false)
const ruleSavable = ref(false)
const ruleValid = ref(false)
const baseValid = ref(true)
const contentDetail = ref<{ saveRule: () => Promise<void>, savable: boolean } | null>(null)

let destroyed = false

const CONTENT_COMPONENTS: Record<string, any> = {
  [TaskRule.RULE_TYPE]: TaskRuleDetail,
  ['TIME-OF-DAY']: TimeRuleDetail,
  ['POMODORO']: PomodoroRuleDetail,
  ['REMOTE']: RemoteRuleDetail
}

const ICONS: Record<string, string> = {
  [TaskRule.RULE_TYPE]: 'window-restore',
  ['TIME-OF-DAY']: 'clock',
  ['POMODORO']: 'stopwatch',
  ['REMOTE']: 'qrcode'
}

const ruleType = computed(() => {
  if (props.rule === null) { return null }
  return (props.rule.constructor as typeof TaskRule).RULE_TYPE
})

const contentComponent = computed(() => {
  if (ruleType.value === null) { return null }
  const component = CONTENT_COMPONENTS[ruleType.value]
  if (!component) { throw new Error(`RULE TYPE UNKNOWN ${ruleType.value}`) }
  return component
})

// `:key="iconName"` on the icon element forces a remount when the icon name
// changes: @fortawesome/vue-fontawesome 3 keeps rendering the first icon
// otherwise (string `icon` props are not re-resolved on update).
const iconName = computed(() => ICONS[ruleType.value as string] || 'question')

const saved = computed(() => (props.rule === null ? false : props.rule.saved))

// `null` (not `false`) when no rule is selected, exactly like the vue 2 getter.
const isLocked = computed<boolean | null>(() => (props.rule === null ? null : props.rule.locked))

const hasPassword = computed<boolean>(() => store.getters.hasPassword)

const hideLock = computed<boolean>(() => hasPassword.value && isLocked.value === true)

const savable = computed(() => (
  props.rule !== null &&
  (ruleSavable.value || baseSavable.value) &&
  !props.rule.locked &&
  ruleValid.value &&
  baseValid.value
))

function onSavableUpdate (newRuleSavable: boolean, newRuleValid: boolean): void {
  assert(typeof newRuleSavable === 'boolean')
  assert(typeof newRuleValid === 'boolean')
  ruleSavable.value = newRuleSavable
  ruleValid.value = newRuleValid
}

function deleteRule (): void {
  if (!isLocked.value && props.rule !== null) {
    emit('delete-rule', props.rule)
  }
}

async function lock (): Promise<void> {
  if (locked.value === false) {
    unlocking.value = false
    locked.value = true
  } else if (isLocked.value === false) {
    locked.value = false
  }

  updateSavable()
}

async function unlock (): Promise<void> {
  if (props.rule === null) { return }

  if (!isLocked.value) {
    unlocking.value = false
    locked.value = !locked.value
  } else if (unlocking.value === true) {
    loading.value = true
    await store.dispatch('relockRule', props.rule)
    await Misc.sleepAsync(50)
    loading.value = false
    unlocking.value = false
  } else {
    loading.value = true
    await store.dispatch('unlockRule', props.rule)
    await Misc.sleepAsync(50)
    loading.value = false
    unlocking.value = true
    locked.value = true
  }

  updateSavable()
}

function loadRule (rule: BaseRule | null): void {
  if (rule === null) { return }

  locked.value = isLocked.value === true

  const unlockWaits: Record<string, number> = store.getters.unlockWaits
  unlocking.value = Object.prototype.hasOwnProperty.call(unlockWaits, rule.ID)
  updateSavable()
}

async function saveRule (): Promise<void> {
  if (props.rule === null) { return }

  if (savable.value && contentDetail.value) {
    loading.value = true
    await contentDetail.value.saveRule()
    if (locked.value) { props.rule.lock() }
    props.rule.save()
    updateSavable()
    await store.dispatch('saveRule', props.rule)
    loading.value = false
  }
}

function updateSavable (): void {
  if (props.rule === null) { return }

  const hasChanged = props.rule.hasChanged({ locked: locked.value })
  baseSavable.value = hasChanged || !saved.value
}

watch(() => props.rule, (rule) => {
  loadRule(rule)
  updateSavable()
})

onMounted(async () => {
  loadRule(props.rule)

  while (!destroyed) {
    await Misc.sleepAsync(100)
    if (props.rule === null) { continue }

    const ruleID = props.rule.ID
    const unlockWait: number = store.getters.getUnlockWait(ruleID)
    if (unlockWait >= props.rule.lockTime) {
      props.rule.unlock()
    }

    const latestRule: BaseRule | null = await store.dispatch('safeGetRuleByID', ruleID)

    if (props.rule !== null && latestRule !== null) {
      // the rule was unlocked in the background (or deleted)
      if (props.rule.locked && !latestRule.locked) {
        props.rule.unlock()
        unlocking.value = false
        locked.value = false
      }
    }

    await Misc.sleepAsync(100)
  }
})

onBeforeUnmount(() => { destroyed = true })

defineExpose({ savable })
</script>

<style lang="scss">
@import "@/assets/scss/vars.scss";

div.rule-detail {
  width: 17rem;
  max-width: 17rem;
}

div#rule-content {
  position: relative;

  & > div#lock-cover {
    &.on {
      position: absolute;
      display: table-row;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color:rgba(255, 255, 255, 0.5);
      z-index: 99;
      color: white;
    }

    &:not(.on) {
      display: none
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
  padding-bottom: 0.5rem;
  padding-top: 0.5rem;
  border-bottom: 2px solid #BBB;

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
      &.invisible { display: none; }
    }

    &:not(:last-child) {
      margin-right: 0.4rem;
    }
    &.large {
      width: 1.2rem;
    }
  }

  div#padding {
    width: -webkit-fill-available;
  };
}
</style>
