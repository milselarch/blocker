<template>
  <div class="progress-bar" :class="sizeClass">
    <div class="progress-fill" :style="{ width: clamped + '%' }"></div>
    <span v-if="showValue" class="progress-value">
      <slot>{{ Math.round(clamped) }}%</slot>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  value?: number
  size?: 'is-small' | 'is-medium' | 'is-large'
  showValue?: boolean
}>(), {
  value: 0,
  size: 'is-medium',
  showValue: false
})

const clamped = computed(() => Math.max(0, Math.min(100, props.value)))
const sizeClass = computed(() => `is-${props.size.replace('is-', '')}`)
</script>

<style lang="scss" scoped>
.progress-bar {
  position: relative;
  display: flex;
  align-items: center;
  background-color: #dcdfe6;
  overflow: hidden;

  &.is-small { height: 0.5rem; }
  &.is-medium { height: 1rem; }
  &.is-large { height: 1.5rem; }
}

.progress-fill {
  height: 100%;
  background-color: #58b7ff;
  transition: width 0.3s ease-out;
}

.progress-value {
  position: absolute;
  left: 0.5rem;
  font-family: 'Inconsolata';
  font-size: 0.8rem;
}
</style>
