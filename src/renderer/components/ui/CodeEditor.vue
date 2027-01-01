<template>
  <div class="vue-codemirror">
    <textarea ref="host" name="codemirror" class="code-editor"></textarea>
  </div>
</template>

<script setup lang="ts">
/**
 * CodeMirror 5 wrapper (replaces `vue-codemirror`, which is Vue 2 only).
 * Behaves like the old component: single line, no newlines, emits the value on
 * every change and reports whether a regex is syntactically valid.
 * The `div.vue-codemirror` root and the `name="codemirror"` textarea keep the
 * DOM shape of the vue 2 component (existing styles/selectors rely on it).
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CodeMirror from 'codemirror'
import 'codemirror/lib/codemirror.css'
import '@/components/rules/modes/HighlightModes'

const props = withDefaults(defineProps<{
  modelValue?: string
  mode?: string
  readonly?: boolean | string
  tabSize?: number
}>(), {
  modelValue: '',
  mode: 'text',
  readonly: false,
  tabSize: 4
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'input', value: string): void
  (event: 'correct-syntax', valid: boolean): void
}>()

const host = ref<HTMLTextAreaElement | null>(null)
let editor: CodeMirror.Editor | null = null
let applyingExternalValue = false

function preventNewline (instance: CodeMirror.Editor, rawChange: CodeMirror.EditorChange): void {
  // codemirror's own typings do not describe cancel()/update() on a change
  const change = rawChange as any

  const hasTypedNewline = (
    change.origin === '+input' &&
    Array.isArray(change.text) &&
    change.text.join('') === ''
  )

  if (hasTypedNewline) {
    change.cancel()
    return
  }

  const hasPastedNewline = (
    change.origin === 'paste' &&
    Array.isArray(change.text) &&
    change.text.length > 1
  )

  if (hasPastedNewline) {
    change.update(change.from, change.to, [change.text.join(' ')])
  }
}

function checkSyntax (value: string): void {
  let valid = true

  if (props.mode === 'regex') {
    try {
      // eslint-disable-next-line no-new
      new RegExp(value)
    } catch (err) {
      if ((err as Error).name === 'SyntaxError') {
        valid = false
      }
    }
  }

  emit('correct-syntax', valid)
}

onMounted(() => {
  if (!host.value) { return }

  editor = CodeMirror.fromTextArea(host.value, {
    tabSize: props.tabSize,
    mode: props.mode,
    theme: 'base16-dark',
    scrollbarStyle: null as any,
    lineNumbers: false,
    readOnly: props.readonly === true || props.readonly === 'nocursor'
  })

  editor.setValue(props.modelValue)
  editor.on('beforeChange', preventNewline)
  editor.on('change', (instance) => {
    if (applyingExternalValue) { return }
    const value = instance.getValue()
    emit('update:modelValue', value)
    emit('input', value)
    checkSyntax(value)
  })
})

watch(() => props.modelValue, (value) => {
  if (!editor) { return }
  if (editor.getValue() === value) { return }

  applyingExternalValue = true
  editor.setValue(value)
  applyingExternalValue = false
})

watch(() => props.mode, (mode) => {
  editor?.setOption('mode', mode)
  checkSyntax(editor?.getValue() ?? '')
})

watch(() => props.readonly, (readonly) => {
  editor?.setOption('readOnly', readonly === true || readonly === 'nocursor')
})

onBeforeUnmount(() => {
  const instance = editor
  editor = null
  if (instance) {
    // restores the textarea and drops codemirror's document level listeners
    ;(instance as any).toTextArea()
  }
})
</script>

<style lang="scss" scoped>
.code-editor {
  width: 100%;
}
</style>
