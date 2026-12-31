<template>
  <div class="names" :class="{ active: ruledata === activerule }">
    <EditInline
      :model-value="ruledata.name"
      :border="false"
      readonly="nocursor"
      :mode="ruledata.nameType"
    />
    <EditInline
      :model-value="ruledata.programName"
      :border="false"
      readonly="nocursor"
      :mode="ruledata.programType"
    />
  </div>
</template>

<script setup lang="ts">
import EditInline from './EditInline.vue'
import type TaskRule from './TaskRule'

defineProps<{
  ruledata: TaskRule
  activerule: TaskRule | null
}>()
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div.names {
  width: 10rem;
  border: 2px solid #dcdfe6;
  padding: 0.3rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;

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
