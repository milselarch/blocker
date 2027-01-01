<template>
  <div class="remote-edit">
    <div id="cam-view" :class="{ visible: cameraOn }">
      <video
        id="camera"
        ref="camera"
        muted
        playsinline
      ></video>

      <button type="button" class="button go-back is-primary" @click="backPress()">
        <span>Go Back</span>
      </button>

      <p id="cam-error" v-show="cameraError">{{ cameraError }}</p>
      <p id="scanstamp">{{ scanstamp }}</p>
      <p id="status">{{ scanStatus }}</p>
    </div>

    <div id="obscurer" :class="{ visible: cameraOn }"></div>

    <EditInlineMode
      id="program"
      title="Program"
      v-model="name"
      :mode="nameMode"
      @mode-change="changeNameMode"
    />

    <EditInlineMode
      id="title"
      title="Window Title"
      v-model="programName"
      :mode="programMode"
      @mode-change="changeProgramMode"
    />

    <button
      id="barcode-wrapper"
      @click="turnOnCamera()"
      :class="{ visible: !cameraOn }"
    >
      <Barcode
        :value="barcodeValue"
        :display-value="false"
        :height="32"
        :width="barcodeWidth"
      />
    </button>

    <div class="field allowance-wrapper is-grouped-multiline is-grouped">
      <div class="control">
        <div class="tags has-addons">
          <span class="tag is-dark is-medium"><span>daily</span></span>
          <span class="tag tag is-info is-medium"><span>{{ dailyAllowance }}</span></span>
        </div>
      </div>

      <div class="control">
        <div class="tags has-addons">
          <span class="tag is-dark is-medium"><span>max</span></span>
          <span class="tag tag is-info is-medium"><span>{{ maxAllowance }}</span></span>
        </div>
      </div>
    </div>

    <input
      id="duration"
      class="text-input"
      v-model="blockDuration"
      :class="{ invalid: inputInvalid }"
    />
    <p id="duration-label">Block duration (seconds)</p>

    <ProgressBar id="progress" :value="progressPercentage" size="is-medium" show-value>
      <span>{{ progressMessage }}</span>
    </ProgressBar>

    <CheckboxButton
      id="usage-checkbox"
      v-model="trackActiveUsage"
      type="is-info"
      :disabled="!enableAllowance"
      @update:model-value="changeCheckbox"
    >
      <span :class="{ selected: trackActive }" class="label">
        Only track active usage
      </span>
    </CheckboxButton>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useStore } from 'vuex'
import jsQR from 'jsqr'
import moment from 'moment'
import Misc from '@/misc'
import Barcode from '@/components/ui/Barcode.vue'
import CheckboxButton from '@/components/ui/CheckboxButton.vue'
import ProgressBar from '@/components/ui/ProgressBar.vue'
import EditInlineMode from './EditInlineMode.vue'
import RemoteRule from './RemoteRule'
import { parseScanPayload } from './scanPayload'
import type { PatternType } from './TaskRule'

/** how often a frame is decoded */
const SCAN_INTERVAL_MS = 120
/** how long the same code is ignored after it was read */
const SCAN_REPEAT_MS = 3000

const props = withDefaults(defineProps<{
  rule: RemoteRule | null
  baseSavable?: boolean
}>(), {
  baseSavable: false
})

const emit = defineEmits<{
  (event: 'savableUpdate', ruleSavable: boolean, ruleValid: boolean): void
}>()

const store = useStore()

const name = ref('')
const nameMode = ref<PatternType>('text')
const programName = ref('')
const programMode = ref<PatternType>('text')
const blockDuration = ref<number | string>(300)
const dailyAllowance = ref<number | string>(600)
const maxAllowance = ref<number | string>(7200)
const enableAllowance = ref(false)
const trackActiveUsage = ref(false)
const barcodeWidth = ref(3)
const barcodeValue = ref('test')
const allowanceLeft = ref(0)
const ruleValid = ref(false)
const ruleSavable = ref(false)

const cameraOn = ref(false)
const cameraError = ref('')
const cameraStream = ref<MediaStream | null>(null)
const scanStatus = ref('')
const scanstamp = ref('')
const cameraEl = ref<HTMLVideoElement | null>(null)

// shallowRef: the progress computeds below read it and must re-evaluate
// once the rule arrives.
const currentRule = shallowRef<RemoteRule | null>(null)
let destroyed = false
let scanLoopId: number | null = null
let scanCanvas: HTMLCanvasElement | null = null
let lastScanContent: string | null = null
let lastDetectedAt = 0

const trackActive = computed(() => trackActiveUsage.value)
const savable = computed(() => ruleSavable.value || props.baseSavable)
const inputInvalid = computed(() => !validDuration(blockDuration.value))

const progressPercentage = computed(() => {
  const rule = currentRule.value
  if (rule === null) { return 0 }
  return (100 * allowanceLeft.value) / rule.maxAllowance
})

const progressMessage = computed(() => {
  const rule = currentRule.value
  if (rule === null) { return 'loading...' }
  return `${Number.parseInt(String(allowanceLeft.value))} / ${rule.maxAllowance}`
})

function validDuration (value: number | string | undefined): boolean {
  const target = value === undefined ? blockDuration.value : value
  return String(target).match(/^[0-9]+$/) !== null
}

function inputValid (value: string, mode: PatternType): boolean {
  if (mode !== 'regex') { return true }

  try {
    // eslint-disable-next-line no-new
    new RegExp(value)
    return true
  } catch (err) {
    if ((err as Error).name !== 'SyntaxError') { throw err }
    return false
  }
}

const nameInputValid = computed(() => inputValid(name.value, nameMode.value))
const programInputValid = computed(() => inputValid(programName.value, programMode.value))

function changeCheckbox (): void {
  updateSavable()
}

function changeNameMode (mode: string): void {
  nameMode.value = mode as PatternType
  updateSavable()
}

function changeProgramMode (mode: string): void {
  programMode.value = mode as PatternType
  updateSavable()
}

function setScanStamp (): void {
  scanstamp.value = moment(new Date()).format('YYYY-MM-DD HH:mm:ss')
}

function describeCameraError (err: unknown): string {
  const name = (err as Error)?.name || 'Error'
  const message = (err as Error)?.message || String(err)

  if (name === 'NotAllowedError' || name === 'SecurityError') { return 'Camera access denied' }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') { return 'No camera found' }
  if (name === 'NotReadableError') { return 'Camera is in use by another application' }
  return `Unable to start camera (${name}: ${message})`
}

async function openCameraStream (): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } }
    })
  } catch (err) {
    const errorName = (err as Error)?.name
    if (errorName === 'OverconstrainedError' || errorName === 'NotFoundError') {
      return navigator.mediaDevices.getUserMedia({ audio: false, video: true })
    }
    throw err
  }
}

async function turnOnCamera (): Promise<void> {
  if (cameraOn.value) { return }

  cameraOn.value = true
  cameraError.value = ''
  scanStatus.value = ''
  scanstamp.value = ''

  try {
    const stream = await openCameraStream()

    // "go back" may have been pressed while we were waiting for the device
    if (!cameraOn.value || destroyed) {
      stream.getTracks().forEach(track => track.stop())
      return
    }

    cameraStream.value = stream
    const video = cameraEl.value
    if (video) {
      video.srcObject = stream
      await video.play()
    }

    if (!cameraOn.value || destroyed) {
      stopCamera()
      return
    }

    startScanLoop()
  } catch (err) {
    console.error('[camera] unable to start', err)
    cameraError.value = describeCameraError(err)
    stopCamera()
  }
}

function backPress (): void {
  stopCamera()
  cameraOn.value = false
  cameraError.value = ''
  scanStatus.value = ''
  scanstamp.value = ''
}

function stopCamera (): void {
  stopScanLoop()

  const stream = cameraStream.value
  if (stream) {
    stream.getTracks().forEach(track => track.stop())
    cameraStream.value = null
  }

  const video = cameraEl.value
  if (video) {
    video.pause()
    video.srcObject = null
    video.removeAttribute('src')
    video.load()
  }
}

function startScanLoop (): void {
  stopScanLoop()

  const tick = (): void => {
    if (destroyed || !cameraOn.value) { return }
    scanLoopId = window.requestAnimationFrame(tick)
    scanTick()
  }

  scanLoopId = window.requestAnimationFrame(tick)
}

function stopScanLoop (): void {
  if (scanLoopId !== null) {
    window.cancelAnimationFrame(scanLoopId)
  }
  scanLoopId = null
}

function scanTick (): void {
  const now = Date.now()
  if (now - lastDetectedAt < SCAN_INTERVAL_MS) { return }

  const video = cameraEl.value
  if (!video || video.readyState < 2 || !video.videoWidth) { return }

  const content = decodeFrame(video)
  if (content !== null) {
    void handleScanContent(content)
  }
}

function decodeFrame (video: HTMLVideoElement): string | null {
  const width = video.videoWidth
  const height = video.videoHeight

  if (!scanCanvas) { scanCanvas = document.createElement('canvas') }

  const canvas = scanCanvas
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }

  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) { return null }

  context.drawImage(video, 0, 0, width, height)
  const image = context.getImageData(0, 0, width, height)
  const result = jsQR(image.data, width, height, { inversionAttempts: 'dontInvert' })

  return result && result.data ? result.data : null
}

async function handleScanContent (content: string): Promise<void> {
  const now = Date.now()

  if (content === lastScanContent && (now - lastDetectedAt) < SCAN_REPEAT_MS) {
    return
  }

  lastScanContent = content
  lastDetectedAt = now
  setScanStamp()

  const payload = parseScanPayload(content)
  if (!payload.ok) {
    scanStatus.value = payload.error ?? 'MALFORMED QR CODE'
    return
  }

  const rule = currentRule.value
  if (rule === null) {
    scanStatus.value = 'BAD RULE null'
    return
  }

  if (!rule.saved) {
    scanStatus.value = `RULE NOT SAVED ${rule.getID()}`
    return
  }

  const [, reason] = await store.dispatch('addRemoteAllowance', {
    amount: (payload.minutes as number) * 60,
    timestamp: payload.stamp,
    rule
  })

  scanStatus.value = reason
}

function loadRule (rule: RemoteRule | null): void {
  if (rule === null) { return }

  name.value = rule.name
  nameMode.value = rule.nameType
  programName.value = rule.programName
  programMode.value = rule.programType
  blockDuration.value = rule.blockDuration
  trackActiveUsage.value = rule.onlyActiveUsage
  dailyAllowance.value = rule.dailyAllowance
  maxAllowance.value = rule.maxAllowance
  enableAllowance.value = rule.enableAllowance
  currentRule.value = rule
  barcodeValue.value = rule.secret === null ? rule.makeSecret() : rule.secret
}

async function saveRule (): Promise<void> {
  const rule = currentRule.value
  if (rule === null) { return }

  const changedAllowance = rule.hasChanged({
    dailyAllowance: Number(dailyAllowance.value),
    enableAllowance: enableAllowance.value,
    maxAllowance: Number(maxAllowance.value)
  })

  rule.setName(name.value, nameMode.value)
  rule.setProgram(programName.value, programMode.value)
  rule.setBlockDuration(Number(blockDuration.value))

  rule.setOnlyActiveUsage(trackActive.value)
  rule.setEnableAllowance(enableAllowance.value)
  rule.setDailyAllowance(parseInt(String(dailyAllowance.value), 10))
  rule.setMaxAllowance(parseInt(String(maxAllowance.value), 10))
  rule.setSecretCode(barcodeValue.value)
  updateSavable()

  if (changedAllowance || !rule.saved) {
    store.commit('resetAllowance', rule)
  }
}

function updateSavable (): void {
  const rule = currentRule.value
  let hasChanged = false

  if (rule instanceof RemoteRule) {
    hasChanged = rule.hasChanged({
      name: name.value,
      nameType: nameMode.value,
      programName: programName.value,
      programType: programMode.value,
      blockDuration: parseInt(String(blockDuration.value), 10),

      onlyActiveUsage: trackActive.value,
      enableAllowance: enableAllowance.value,
      dailyAllowance: parseInt(String(dailyAllowance.value), 10),
      maxAllowance: parseInt(String(maxAllowance.value), 10),

      secret: barcodeValue.value
    })
  }

  ruleValid.value = (
    validDuration(blockDuration.value) &&
    nameInputValid.value &&
    programInputValid.value
  )

  ruleSavable.value = hasChanged && ruleValid.value
  emit('savableUpdate', ruleSavable.value, ruleValid.value)
}

watch(() => props.rule, (rule) => {
  loadRule(rule)
  updateSavable()
})

watch([name, programName, blockDuration, enableAllowance, dailyAllowance, maxAllowance], () => {
  updateSavable()
})

onMounted(async () => {
  loadRule(props.rule)

  while (!destroyed) {
    const rule = currentRule.value
    if (rule !== null) {
      allowanceLeft.value = store.getters.getAllowanceLeft(rule.getID())
    }
    await Misc.sleepAsync(250)
  }
})

onBeforeUnmount(() => {
  destroyed = true
  stopCamera()
})

defineExpose({ saveRule, savable })
</script>

<style lang="scss">
@import "@/assets/scss/vars.scss";

div.remote-edit {
  & > div#obscurer {
    width: 100%;
    height: 100%;
    opacity: 0.9;
    position: absolute;
    z-index: 100;
    background-color: white;

    &:not(.visible) {
      display: none;
    }
  }

  & > div#cam-view {
    width: 100%;
    height: 100%;
    opacity: 1;
    position: absolute;

    &, & * {
      z-index: 102;
    }
    
    & video#camera {
      transform: scaleX(1);
      display: block;
      width: 100%;
      max-width: 32rem;
      max-height: 45vh;
      min-height: 12rem;
      margin-left: auto;
      margin-right: auto;
      background-color: #111;
      object-fit: contain;
    }

    & > p#cam-error {
      color: #a00;
    }

    &:not(.visible) {
      display: none;
    }

    & > .go-back {
      width: 100%;
      font-weight: 700;
      font-family: 'Inconsolata';
    }

    & > p {
      width: fit-content;
      word-wrap: break-word;
      word-break: break-all;
      font-weight: 700;
      padding-top: 0.5rem;
      text-align: center;
      margin: auto;

      &#scanstamp {
        font-family: 'Inconsolata';
      }
    }
  }

  & button#barcode-wrapper {
    width: 100%;
    margin-top: 1rem;
    margin-bottom: 1rem;
    margin-left: auto;
    margin-right: auto;

    background-color: white;
    border: none;
    color: white;
    text-align: center;
    text-decoration: none;
    display: inline-block;
    outline: 3px solid #EEE;
    border-radius: 6px;
    cursor: pointer;

    &, & * {
      z-index: 101;
    }

    &:hover {
      outline: 3px solid $twitter;
    }
    &:active {
      outline: 3px solid $primary;
    }
    &:not(.visible) * {
      z-index: 1;
    }
  }

  & #barcode {
    width: fit-content;
    height: fit-content;
    margin-left: auto;
    margin-right: auto;
    display: flex;
  }

  & div.rule-detail {
    width: 17rem;
    max-width: 17rem;
  }

  & input.text-input {
    border-radius: 0px;
    border: 0px;
    border-bottom: 2px solid #dcdfe6;
    font-size: 1rem;
    font-family: 'Abel';
    padding: 0.2rem;
    width: 100%;

    &:focus, &:focus, &:focus{
      outline: none;
    }

    &.invalid {
      border-bottom: 2px solid $warning;
    }
  }

  & p.input-label {
    margin-left: 0.2rem;
  }

  & div.toggle-allowance {
    margin-left: auto;
    margin-right: auto;
    margin-top: 0rem;
    width: fit-content;

    & p#allowance-status {
      font-family: "Staatliches";

      &:not(.enabled) {
        color: #AAA;
      }
    }
  }

  & #progress {
    margin-top: 1rem;
    margin-bottom: 0.5rem;

    & span {
      font-family: "Inconsolata";
      display: table-cell;
    }
  }

  & div.allowance-wrapper {
    margin-top: 0rem;
    display: flex;
    justify-content: center;

    & .tag {
      font-family: "Inconsolata";
      font-weight: 700;
    } 
  }

  & #usage-checkbox {
    font-family: "Inconsolata";
    font-size: 1rem;
    margin-left: auto;
    margin-right: auto;
    margin-top: 0.5rem;
    display: flex;
    justify-content: center;

    & .label {
      color: #555;
      margin-top: auto;
      margin-bottom: auto;
      margin-left: auto;
      margin-right: auto;
      display: flex;

      &.selected {
        color: white;
      }
    }
  }

  & #program {
    margin-bottom: 0.3rem;
  }

  & p#duration-label {
    margin-left: 0.2rem;
  }

  & #duration {
    margin-top: 1rem !important;

  }

  @keyframes unlocking {
    0% {
      color: $twitter;
    }
    50% {
      color: $primary;
    }
    100% {
      color: $twitter;
    }
  }

  & div.detail-icons {
    border-bottom: 2px solid grey;

    display: flex;
    padding-left: 0rem;
    padding-right: 0rem;
    margin-bottom: 1rem;
    flex-direction: row;
    align-items: center;

    & .icon {
      &.rule-icon {
        &.muted {
          color: #dcdfe6;
        }
      }

      &.save-icon {
        &:not(.savable) {
          color: #dcdfe6;
        }
        &.savable {
          cursor: pointer;
          &:hover { color: $twitter; }
          &:active { color: $primary; }
        }
      }

      &.delete-icon {
        cursor: pointer;

        &:not(.deletable) {
          color: $disabled;
        }
        &.deletable {
          &:hover { color: $delete-hover; }
          &:active { color: $delete-active; }
        }
      }

      &.lock {
        cursor: pointer;
        &.unlocking {
          animation-name: unlocking;
          animation-duration: 1s;
          animation-iteration-count: infinite;
        }

        &:hover { color: $light-blue; }
        &:active { color: $primary; }
      }

      &:not(:last-child) {
        margin-right: 0.4rem;
      }
      &.large {
        width: 1.3rem;
      }
    }

    div#padding {
      width: -webkit-fill-available;
    };
  }
}
</style>
