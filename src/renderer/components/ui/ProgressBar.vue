<template>
  <div class="progress-wrapper">
    <progress
      class="progress"
      :class="[size, type]"
      :max="max"
      :value="value"
    >{{ formatted }}</progress>
    <p v-if="showValue" class="progress-value"><slot>{{ formatted }}</slot></p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  value?: number
  max?: number
  size?: string
  type?: string
  showValue?: boolean
}>(), {
  value: 0,
  max: 100,
  size: undefined,
  type: 'is-darkgrey',
  showValue: false
})

const formatted = computed(() => {
  const rounded = Math.round(props.value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2)
})
</script>
