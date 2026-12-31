<template>
  <button
    type="button"
    class="checkbox-button"
    :class="{ active: modelValue, disabled }"
    :disabled="disabled"
    @click="toggle"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
const props = defineProps<{
  modelValue?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{ (event: 'update:modelValue', value: boolean): void }>()

function toggle (): void {
  if (props.disabled) { return }
  emit('update:modelValue', !props.modelValue)
}
</script>

<style lang="scss" scoped>
.checkbox-button {
  border: 2px solid #dcdfe6;
  background: transparent;
  padding: 0.4rem 0.8rem;
  cursor: pointer;
  font-family: 'Inconsolata';

  &.active {
    background-color: #58b7ff;
    border-color: #58b7ff;
    color: white;
  }

  &.disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}
</style>
