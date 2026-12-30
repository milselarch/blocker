<template>
  <label class="switch-toggle" :class="{ disabled, rounded }">
    <input
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="switch-track"><span class="switch-thumb"></span></span>
    <span class="switch-label"><slot /></span>
  </label>
</template>

<script setup lang="ts">
defineProps<{
  modelValue?: boolean
  disabled?: boolean
  rounded?: boolean
}>()

const emit = defineEmits<{ (event: 'update:modelValue', value: boolean): void }>()

function onChange (event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement).checked)
}
</script>

<style lang="scss" scoped>
.switch-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;

  input { display: none; }

  &.disabled { cursor: not-allowed; opacity: 0.6; }
}

.switch-track {
  position: relative;
  width: 2.2rem;
  height: 1.1rem;
  background-color: #dcdfe6;
  transition: background-color 0.2s;

  &.rounded { border-radius: 1rem; }
}

.switch-thumb {
  position: absolute;
  top: 0.15rem;
  left: 0.15rem;
  width: 0.8rem;
  height: 0.8rem;
  background-color: white;
  transition: transform 0.2s;
}

.switch-toggle input:checked + .switch-track {
  background-color: #58b7ff;
}

.switch-toggle input:checked + .switch-track .switch-thumb {
  transform: translateX(1.1rem);
}
</style>
