<template>
  <div class="b-slider is-primary" ref="root">
    <div class="b-slider-track" ref="track" @mousedown="onTrackMouseDown">
      <div class="b-slider-fill" :style="barStyle"></div>
      <div class="b-slider-thumb-wrapper" :style="wrapperStyle">
        <span class="is-primary is-medium" :data-label="modelValue">
          <div
            class="b-slider-thumb"
            tabindex="0"
            role="slider"
            :aria-valuenow="modelValue"
            :aria-valuemin="min"
            :aria-valuemax="max"
            aria-orientation="horizontal"
            @mousedown.stop="onThumbMouseDown"
            @keydown.left.prevent="nudge(-step)"
            @keydown.right.prevent="nudge(step)"
            @keydown.down.prevent="nudge(-step)"
            @keydown.up.prevent="nudge(step)"
          ></div>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Vue 3 port of buefy's slider: same class names, so buefy's stylesheet (which
 * the app imports) renders it identically.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{
  modelValue?: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
}>(), {
  modelValue: 0,
  min: 0,
  max: 100,
  step: 1,
  disabled: false
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: number): void
  (event: 'change', value: number): void
  (event: 'dragging', value: number): void
}>()

const root = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const dragging = ref(false)

const percent = computed(() => {
  const span = props.max - props.min
  if (span <= 0) { return 0 }
  return ((props.modelValue - props.min) / span) * 100
})

const barStyle = computed(() => ({ width: `${percent.value}%`, left: '0%' }))
const wrapperStyle = computed(() => ({ left: `${percent.value}%` }))

function emitValue (value: number): void {
  const clamped = Math.min(props.max, Math.max(props.min, value))
  if (clamped !== props.modelValue) {
    emit('update:modelValue', clamped)
    emit('dragging', clamped)
  }
}

function valueFromEvent (event: MouseEvent | TouchEvent): void {
  const el = track.value
  if (!el) { return }

  const rect = el.getBoundingClientRect()
  const clientX = 'touches' in event ? event.touches[0].clientX : event.clientX
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  const raw = props.min + ratio * (props.max - props.min)
  emitValue(Math.round(raw / props.step) * props.step)
}

function onTrackMouseDown (event: MouseEvent): void {
  if (props.disabled) { return }
  valueFromEvent(event)
  dragging.value = true
}

function onThumbMouseDown (event: MouseEvent): void {
  if (props.disabled) { return }
  event.preventDefault()
  dragging.value = true
}

function onMouseMove (event: MouseEvent): void {
  if (dragging.value) { valueFromEvent(event) }
}

function onMouseUp (): void {
  if (!dragging.value) { return }
  dragging.value = false
  emit('change', props.modelValue)
}

function nudge (delta: number): void {
  if (props.disabled) { return }
  emitValue(props.modelValue + delta)
  emit('change', props.modelValue)
}

onMounted(() => {
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
})

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
})
</script>
