<template>
  <div
    class="dropdown dropdown-menu-animation is-mobile-modal"
    :class="{ 'is-active': open }"
    ref="host"
  >
    <div
      role="button"
      aria-haspopup="true"
      class="dropdown-trigger"
      @click="toggle"
    >
      <slot name="trigger" />
    </div>

    <div
      class="background"
      :aria-hidden="!open"
      :style="{ display: open ? '' : 'none' }"
      @click="open = false"
    ></div>

    <div
      class="dropdown-menu"
      :aria-hidden="!open"
      :style="{ display: open ? '' : 'none' }"
    >
      <div role="list" class="dropdown-content">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const open = ref(false)
const host = ref<HTMLElement | null>(null)

defineExpose({
  close: () => { open.value = false }
})

function toggle (): void {
  open.value = !open.value
}

function onDocumentClick (event: MouseEvent): void {
  if (!open.value) { return }
  if (host.value && !host.value.contains(event.target as Node)) {
    open.value = false
  }
}

onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))
</script>
