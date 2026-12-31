<template>
  <div class="toast-host">
    <div
      v-for="message in queue.messages"
      :key="message.id"
      class="toast"
      :class="[message.type, message.position]"
      @click="dismiss(message.id)"
    >
      {{ message.message }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useToastQueue, toast } from '@/toast'

const queue = useToastQueue()
const dismiss = toast.dismiss
</script>

<style lang="scss" scoped>
.toast-host {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 600;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding-top: 1rem;
}

.toast {
  pointer-events: auto;
  cursor: pointer;
  padding: 0.6rem 1rem;
  color: white;
  font-family: 'Abel';
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);

  &.is-danger { background-color: #f14668; }
  &.is-warning { background-color: #ffdd57; color: #333; }
  &.is-info { background-color: #58b7ff; }
  &.is-success { background-color: #48c774; }

  &.is-bottom { margin-top: auto; margin-bottom: 1rem; }
}
</style>
