<template>
  <div class="toast-container">
    <div
      v-for="message in queue.messages"
      :key="message.id"
      class="toast"
      :class="[message.type, message.position]"
      role="alert"
      :aria-hidden="false"
    >
      <div>{{ message.message }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useToastQueue, toast } from '@/toast'

const queue = useToastQueue()
const dismiss = toast.dismiss
</script>

<style lang="scss" scoped>
.toast-container {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  overflow: hidden;

  .toast {
    pointer-events: auto;
    cursor: pointer;
    margin: 0.5rem 0;
    padding: 0.75em 1.5em;
    border-radius: 6px;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);

    // buefy 3 only styles toasts inside a `.notices` wrapper, so the colours
    // come from the palette in App.vue directly (default: info)
    background: var(--bulma-info);
    color: var(--bulma-info-invert);

    &.is-warning { background: var(--bulma-warning); color: var(--bulma-warning-invert); }
    &.is-danger { background: var(--bulma-danger); color: var(--bulma-danger-invert); }
    &.is-success { background: var(--bulma-success); color: var(--bulma-success-invert); }
  }

  .is-bottom {
    margin-top: auto;
  }
}
</style>
