<template>
  <div class="control">
    <label
      class="b-checkbox checkbox button"
      :class="[{ checked: modelValue, 'is-disabled': disabled }, modelValue ? type : null]"
    >
      <slot />
      <input
        type="checkbox"
        :checked="modelValue"
        :disabled="disabled"
        @change="onChange"
      >
    </label>
  </div>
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
