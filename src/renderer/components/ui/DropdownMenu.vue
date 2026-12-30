<template>
  <div class="dropdown-menu-host" :class="{ 'is-active': open }" ref="host">
    <div class="dropdown-trigger" @click="toggle">
      <slot name="trigger" />
    </div>

    <div class="dropdown-panel" v-if="open">
      <slot />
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

<style lang="scss" scoped>
.dropdown-menu-host {
  position: relative;
  display: inline-block;
}

.dropdown-panel {
  position: absolute;
  right: 0;
  top: 100%;
  z-index: 500;
  min-width: 12rem;
  background-color: white;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
}
</style>
