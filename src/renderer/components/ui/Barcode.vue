<template>
  <div id="barcode"><svg ref="svg"></svg></div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import JsBarcode from 'jsbarcode'

const props = withDefaults(defineProps<{
  value: string
  displayValue?: boolean
  height?: number
  width?: number
}>(), {
  displayValue: false,
  height: 32,
  width: 3
})

const svg = ref<SVGSVGElement | null>(null)

function render (): void {
  if (!svg.value) { return }

  try {
    JsBarcode(svg.value, props.value, {
      displayValue: props.displayValue,
      height: props.height,
      width: props.width
    })
  } catch (err) {
    // jsbarcode throws when the value contains characters it can not encode
    console.error('[barcode] unable to render', err)
  }
}

onMounted(render)
watch(() => [props.value, props.displayValue, props.height, props.width], render)
</script>
