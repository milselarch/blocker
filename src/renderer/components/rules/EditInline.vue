<template>
  <div
    class="editor"
    :class="{ disabled, border }"
  >
    <CodeEditor
      :model-value="modelValue"
      :mode="mode"
      :readonly="readonly"
      @update:model-value="onChange"
      @correct-syntax="onSyntaxValidity"
    />
  </div>
</template>

<script setup lang="ts">
import CodeEditor from '@/components/ui/CodeEditor.vue'

withDefaults(defineProps<{
  modelValue?: string
  mode?: string
  disabled?: boolean
  border?: boolean
  readonly?: boolean | string
}>(), {
  modelValue: 'TEST',
  mode: 'text',
  disabled: false,
  border: true,
  readonly: false
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'input', value: string): void
  (event: 'correctSyntax', valid: boolean): void
}>()

function onChange (value: string): void {
  emit('update:modelValue', value)
  emit('input', value)
}

function onSyntaxValidity (valid: boolean): void {
  emit('correctSyntax', valid)
}
</script>

<style lang="scss">
@import "@/assets/scss/vars.scss";
$editor-font: 'Abel';
$editor-font-size: 1rem;

button.mode-button {
  all: unset;
  font-family: $editor-font;
  font-size: $editor-font-size;
  font-weight: bold;
  border: 2px solid #dcdfe6;
  padding: 0.2rem;
  text-align: center;
}

.disabled {
  display: none;
}

.editor {
  height: fit-content;

  &.border {
    padding-left: 0.5rem;
    padding-right: 0.5rem;
    padding-top: 0.3rem;
    padding-bottom: 0.3rem;
    border: 2px solid #dcdfe6;
  }
}

.CodeMirror {
  text-align: left!important;
  height: auto;
  width: 100%;

  & pre {
    font-family: $editor-font;
    font-size: $editor-font-size;
    padding-left: 0px;
    font-size: 1rem;
    & > * {
      font-family: $editor-font;
      font-size: $editor-font-size;
    }
    & span {
      font-family: $editor-font;
      font-size: $editor-font-size;
      & span.cm-a { background: #aad1f7; }
      & span.cm-g0 { background: #daffa7; color: #000; }
      & span.cm-g1 { background: #b4fa50; color: #000; }
      & span.cm-g2 { background: #8cd400; color: #000; } 
      & span.cm-g3 { background: #26b809; color: #fff; } 
      & span.cm-g4 { background: #30ea60; color: #000; } 
      & span.cm-g5 { background: #0c8d15; color: #fff; } 
      & span.cm-b { background: #ffc080; color: #753e07; }
      & span.cm-err {background: #e30000; color: #fff; } 
    }
  }
  & .CodeMirror-lines {
    padding: 0px;
  }
}

.regex {
  font-family: $editor-font;
  font-size: $editor-font-size;
  overflow-x: scroll;
  overflow-y: hidden;
  white-space: nowrap;
  padding-bottom: 0.5rem;
  padding-top: 0.5rem;
  display: flex;
  text-align: start;
  height: 1rem;
} .regex * {
  font-family: $editor-font;
  font-size: $editor-font-size;
  height: 1rem;
}

div.regex {
  border-bottom: 1px solid #dcdfe6;
}

div.regex::-webkit-scrollbar {
  width: 0px;
  height: 0px;
}

.regex b     {background: #aad1f7;} 
/* metasequence */
.regex i     {background: #e3e3e3;} 
/* char class */
.regex i b   {background: #9fb6dc;} 
/* char class: metasequence */
.regex i u   {background: #c3c3c3;} 
/* char class: range-hyphen */
.regex b.g1  {background: #b4fa50; color: #000;} 
/* group: depth 1 */
.regex b.g2  {background: #8cd400; color: #000;} 
/* group: depth 2 */
.regex b.g3  {background: #26b809; color: #fff;} 
/* group: depth 3 */
.regex b.g4  {background: #30ea60; color: #000;} 
/* group: depth 4 */
.regex b.g5  {background: #0c8d15; color: #fff;} 
/* group: depth 5 */
.regex b.err {background: #e30000; color: #fff;} 
/* error */
.regex b, .regex i, .regex u {
  font-weight: normal;
  font-style: normal;
  text-decoration: none;
  display: flex;
}

.regex[contenteditable]:focus {
  outline: 0px solid transparent;
  display: flex;
  height: 1rem;
}

</style>
