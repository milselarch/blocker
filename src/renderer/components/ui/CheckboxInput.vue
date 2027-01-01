<template>
  <label
    class="b-checkbox checkbox"
    :class="{ 'is-disabled': disabled }"
  >
    <input
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    >
    <span class="check" :class="type"></span>
    <span class="control-label"><slot /></span>
  </label>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  modelValue?: boolean
  disabled?: boolean
  type?: string
}>(), {
  modelValue: false,
  disabled: false,
  type: undefined
})

const emit = defineEmits<{ (event: 'update:modelValue', value: boolean): void }>()

function onChange (event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement).checked)
}
</script>
