<template>
  <div id="mode-edit-inline">
    <div class="texts">
      <p>{{ title }}</p>
      <p v-on:click="changeMode" id="mode">{{ modeText }}</p>
    </div>
    <EditInline
      :model-value="editValue"
      @input="changeVal"
      @correct-syntax="onSyntaxValidity"
      :mode="editMode"
      :disabled="editMode === 'none'"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import EditInline from './EditInline.vue'

const props = defineProps<{
  title?: string
  value?: string
  modelValue?: string
  mode?: string
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'input', value: string): void
  (event: 'mode-change', mode: string): void
  (event: 'correctSyntax', valid: boolean): void
}>()

const MODES = ['text', 'wildcard', 'regex', 'none']
const MODE_LABELS: Record<string, string> = {
  text: 'text',
  wildcard: 'wildcard',
  regex: 'regex',
  none: 'off'
}

const editMode = ref(props.mode || 'text')
const editValue = ref(props.modelValue ?? props.value ?? '')

const modeText = computed(() => MODE_LABELS[editMode.value] || editMode.value)

watch(() => props.modelValue ?? props.value, (value) => {
  editValue.value = value ?? ''
})

watch(() => props.mode, (mode) => {
  if (mode) { editMode.value = mode }
})

function changeMode (): void {
  const index = MODES.indexOf(editMode.value)
  editMode.value = MODES[(index + 1) % MODES.length]
  emit('mode-change', editMode.value)
}

function changeVal (value: string): void {
  editValue.value = value
  emit('update:modelValue', value)
  emit('input', value)
}

function onSyntaxValidity (valid: boolean): void {
  emit('correctSyntax', valid)
}
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.texts {
  display: flex;
  flex-direction: row;
  justify-content: space-between;

  & p#mode {
    font-family: 'Ubuntu Mono';
    font-weight: bold;
    padding-left: 1rem;
    padding-right: 1rem; 
    background-color: #dcdfe6;
    user-select: none;
    cursor: pointer;

    &:hover {
      color: $twitter;
    }

    &:active {
      color: $primary;
    }
  }
}
</style>
