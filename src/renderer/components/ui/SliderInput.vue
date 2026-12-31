<template>
  <input
    type="range"
    class="slider-input"
    :min="min"
    :max="max"
    :value="modelValue"
    :disabled="disabled"
    @input="onInput"
    @change="onChange"
  />
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  modelValue?: number
  min?: number
  max?: number
  disabled?: boolean
}>(), {
  modelValue: 0,
  min: 0,
  max: 100
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: number): void
  (event: 'change', value: number): void
  (event: 'dragging', value: number): void
}>()

function valueOf (event: Event): number {
  return Number((event.target as HTMLInputElement).value)
}

function onInput (event: Event): void {
  const value = valueOf(event)
  emit('update:modelValue', value)
  emit('dragging', value)
}

function onChange (event: Event): void {
  emit('change', valueOf(event))
}

// keep the prop in the emitted flow for consumers that only listen to change
void props
</script>

<style lang="scss" scoped>
.slider-input {
  width: 100%;
  accent-color: #58b7ff;
  cursor: pointer;
}
</style>
