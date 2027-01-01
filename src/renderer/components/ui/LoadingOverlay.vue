<template>
  <div
    v-if="active"
    class="loading-overlay is-active"
    :class="{ 'is-full-page': fullPage }"
  >
    <div class="loading-background"></div>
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
