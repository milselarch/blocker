<template>
  <div class="names" :class="{ active: ruledata === activerule }">
    <p>{{ timeRange }}</p>
    <p>{{ startWait }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type TimeRule from './TimeRule'

const props = defineProps<{
  ruledata: TimeRule
  activerule: TimeRule | null
}>()

const startWait = computed(() => `${props.ruledata.startWait}s`)

const timeRange = computed(() => {
  const start = props.ruledata.getMomentStart().format('hh:mm A')
  const end = props.ruledata.getMomentEnd().format('hh:mm A')
  return `${start} — ${end}`
})
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.names {
  width: 10rem;
  border: 2px solid #dcdfe6;
  padding: 0.3rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;

  & p {
    font-family: 'Staatliches';
    color: #666;
  }

  &:hover {
    cursor: pointer;
    border: 2px solid $twitter;
  }
  &:active {
    cursor: pointer;
    border: 2px solid $primary;
  }

  &.active {
    border: 2px solid $twitter;
    &:hover { border: 2px solid $primary; }
    &:active { border: 2px solid $selected-hover; }
  }
}

</style>
