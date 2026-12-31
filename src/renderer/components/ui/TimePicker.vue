<template>
  <div class="time-picker">
    <p class="field-label">{{ label }}</p>
    <div class="time-inputs">
      <select v-model.number="hours">
        <option v-for="hour in hoursList" :key="hour" :value="hour">
          {{ pad(hour) }}
        </option>
      </select>
      <span class="separator">:</span>
      <select v-model.number="minutes">
        <option v-for="minute in minutesList" :key="minute" :value="minute">
          {{ pad(minute) }}
        </option>
      </select>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  label?: string
  modelValue: Date
}>()

const emit = defineEmits<{ (event: 'update:modelValue', value: Date): void }>()

const hoursList = Array.from({ length: 24 }, (_, index) => index)
const minutesList = Array.from({ length: 60 }, (_, index) => index)

const hours = computed({
  get: () => props.modelValue.getHours(),
  set: (value: number) => emit('update:modelValue', withTime(value, minutes.value))
})

const minutes = computed({
  get: () => props.modelValue.getMinutes(),
  set: (value: number) => emit('update:modelValue', withTime(hours.value, value))
})

function withTime (newHours: number, newMinutes: number): Date {
  const date = new Date(props.modelValue.getTime())
  date.setHours(newHours, newMinutes, 0, 0)
  return date
}

function pad (value: number): string {
  return String(value).padStart(2, '0')
}
</script>

<style lang="scss" scoped>
.field-label {
  font-family: 'Abel';
  padding: 0.3rem 0.5rem;
  margin-bottom: 0;
  background-color: #555;
  color: white;
}

.time-inputs {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  border: 2px solid #555;
  padding: 0.2rem;

  select {
    font-family: 'Staatliches';
    font-size: 1rem;
    color: #666;
    border: none;
    background: transparent;
  }
}

.separator {
  font-family: 'Staatliches';
  color: #666;
}
</style>
