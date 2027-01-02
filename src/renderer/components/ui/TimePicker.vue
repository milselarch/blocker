<template>
  <div class="b-clockpicker control is-primary">
    <div class="dropdown dropdown-menu-animation is-mobile-modal" :class="{ 'is-active': open }">
      <div
        role="button"
        aria-haspopup="true"
        class="dropdown-trigger"
        @click="toggle"
      >
        <div class="control is-clearfix">
          <input
            type="text"
            autocomplete="off"
            readonly
            class="input"
            :value="displayValue"
          >
        </div>
      </div>

      <div
        class="background"
        :aria-hidden="!open"
        :style="{ display: open ? '' : 'none' }"
        @click="open = false"
      ></div>
      <div class="dropdown-menu" :aria-hidden="!open" :style="{ display: open ? '' : 'none' }">
        <div class="dropdown-content">
          <div custom class="card">
            <div class="card-content">
              <div
                class="b-clockpicker-body"
                :style="{ width: faceSize + 'px', height: faceSize + 'px' }"
              >
                <div class="b-clockpicker-time">
                  <div
                    class="b-clockpicker-btn"
                    :class="{ active: selectingHour }"
                    @click="selectingHour = true"
                  >Hours</div>
                  <span
                    class="b-clockpicker-btn"
                    :class="{ active: !selectingHour }"
                    @click="selectingHour = false"
                  >Min</span>
                </div>

                <div class="b-clockpicker-period">
                  <div
                    class="b-clockpicker-btn"
                    :class="{ active: meridian === 'AM' }"
                    @click="onMeridianClick('AM')"
                  >AM</div>
                  <div
                    class="b-clockpicker-btn"
                    :class="{ active: meridian === 'PM' }"
                    @click="onMeridianClick('PM')"
                  >PM</div>
                </div>

                <div
                  class="b-clockpicker-face"
                  @mousedown="onMouseDown"
                  @mouseup="onMouseUp"
                  @mousemove="onDragMove"
                >
                  <div class="b-clockpicker-face-outer-ring" ref="clock">
                    <div class="b-clockpicker-face-hand" :style="handStyle"></div>
                    <span
                      v-for="(num, index) of faceNumbers"
                      :key="index"
                      class="b-clockpicker-face-number"
                      :class="{ active: num.value === faceValue }"
                      :style="{ transform: numberTranslate(num.value) }"
                    ><span>{{ num.label }}</span></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Vue 3 port of buefy's b-clockpicker (12 hour clock face, dropdown).
 * Markup and class names match buefy's so its stylesheet applies unchanged.
 */
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  modelValue: Date
}>()

const emit = defineEmits<{ (event: 'update:modelValue', value: Date): void }>()

const PICKER_SIZE = 290
const OUTER_PADDING = 12
const INDICATOR_SIZE = 40
const PADDING_INNER = 5
const MINUTES_STEP = 5

const open = ref(false)
const selectingHour = ref(true)
const dragging = ref(false)
const clock = ref<HTMLElement | null>(null)

const hours = computed(() => props.modelValue.getHours())
const minutes = computed(() => props.modelValue.getMinutes())
const meridian = computed(() => (hours.value >= 12 ? 'PM' : 'AM'))

const faceSize = computed(() => PICKER_SIZE - OUTER_PADDING * 2)

const displayValue = computed(() => {
  const hour = hours.value
  const period = hour < 12 ? 'AM' : 'PM'
  let display = hour > 12 ? hour - 12 : hour
  if (display === 0) { display = 12 }
  return `${pad(display)}:${pad(minutes.value)} ${period}`
})

const faceNumbers = computed(() => {
  if (selectingHour.value) {
    return Array.from({ length: 12 }, (_, i) => {
      const value = meridian.value === 'AM' ? (i + 1) % 12 : (i + 1) + (i + 1 === 12 ? 0 : 12)
      return { value, label: String(i + 1) }
    })
  }

  const list = []
  for (let i = 0; i < 60; i += MINUTES_STEP) {
    list.push({ value: i, label: pad(i) })
  }
  return list
})

const faceValue = computed(() => (selectingHour.value ? hours.value : minutes.value))

// mirrors buefy's Clockpicker: in the 12 hour format the hour face only spans the
// current meridiem (12 numbers, 30 degrees apart) instead of all 24 hours
const faceMin = computed(() => (selectingHour.value && meridian.value === 'PM' ? 12 : 0))
const faceMax = computed(() => {
  if (!selectingHour.value) { return 59 }
  return meridian.value === 'AM' ? 11 : 23
})
const faceCount = computed(() => faceMax.value - faceMin.value + 1)
const degreesPerUnit = computed(() => 360 / faceCount.value)
const degrees = computed(() => (degreesPerUnit.value * Math.PI) / 180)
const radius = computed(() => faceSize.value / 2)
const outerRadius = computed(() => radius.value - PADDING_INNER - INDICATOR_SIZE / 2)

const prevAngle = ref(720)

function handAngle (value: number): number {
  return degreesPerUnit.value * (value - faceMin.value)
}

const handStyle = computed(() => {
  const target = handAngle(faceValue.value)
  // rotate the short way to the target so the hand does not spin around
  let current = prevAngle.value
  while (current < 0) { current += 360 }
  const modDiff = (target - current) % 360
  const shortest = 180 - Math.abs(Math.abs(modDiff) - 180)
  const diff = (modDiff + 360) % 360 < 180 ? shortest : -shortest
  return {
    transform: `rotate(${current + diff}deg) scaleY(1)`,
    transition: '.3s cubic-bezier(.25,.8,.50,1)'
  }
})

function numberTranslate (value: number): string {
  const x = Math.round(outerRadius.value * Math.sin((value - faceMin.value) * degrees.value))
  const y = Math.round(-outerRadius.value * Math.cos((value - faceMin.value) * degrees.value))
  return `translate(${x}px, ${y}px)`
}

function pad (value: number): string {
  return String(value).padStart(2, '0')
}

function toggle (): void {
  open.value = !open.value
}

function apply (hour: number, minute: number): void {
  const next = new Date(props.modelValue.getTime())
  next.setHours(hour, minute, 0, 0)
  emit('update:modelValue', next)
}

function onClockInput (value: number): void {
  if (selectingHour.value) {
    apply(value, minutes.value)
    selectingHour.value = false
  } else {
    apply(hours.value, value)
  }
}

function onMeridianClick (value: string): void {
  if (value === meridian.value) { return }
  const hour = hours.value
  apply(value === 'PM' ? (hour + 12) % 24 : (hour + 12) % 24, minutes.value)
}

function valueFromEvent (event: MouseEvent): void {
  const el = clock.value
  if (!el) { return }

  const rect = el.getBoundingClientRect()
  const center = { x: rect.width / 2, y: -rect.width / 2 }
  const coords = { x: event.clientX - rect.left, y: rect.top - event.clientY }

  const value = 2 * Math.atan2(
    coords.y - center.y - Math.sqrt((coords.x - center.x) ** 2 + (coords.y - center.y) ** 2),
    coords.x - center.x
  )
  const angle = Math.round(Math.abs(value * 180 / Math.PI) + 360) % 360
  let next = Math.round(angle / degreesPerUnit.value) + faceMin.value

  if (angle >= (360 - degreesPerUnit.value / 2)) {
    next = faceMin.value
  }

  onClockInput(next)
}

function onMouseDown (event: MouseEvent): void {
  event.preventDefault()
  dragging.value = true
  valueFromEvent(event)
}

function onMouseUp (): void {
  dragging.value = false
}

function onDragMove (event: MouseEvent): void {
  if (!dragging.value) { return }
  event.preventDefault()
  valueFromEvent(event)
}

watch(faceValue, () => {
  prevAngle.value = handAngle(faceValue.value)
})
</script>
