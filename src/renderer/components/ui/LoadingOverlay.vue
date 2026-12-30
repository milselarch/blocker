<template>
  <div v-if="active" class="loading-overlay" :class="{ 'is-full-page': fullPage }">
    <div class="loading-icon"></div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  active?: boolean
  fullPage?: boolean
}>(), {
  active: false,
  fullPage: false
})
</script>

<style lang="scss" scoped>
.loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.35);
  z-index: 400;

  &.is-full-page {
    position: fixed;
  }
}

.loading-icon {
  width: 2rem;
  height: 2rem;
  border: 3px solid #fff;
  border-top-color: transparent;
  border-radius: 50%;
  animation: loading-spin 0.8s linear infinite;
}

@keyframes loading-spin {
  to { transform: rotate(360deg); }
}
</style>
