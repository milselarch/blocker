<template>
  <div class="remote-edit">
    <div
      id="cam-view"
      v-bind:class="{visible: cameraOn}"
    >
      <video
        id="camera"
        ref="camera"
        muted
        playsinline
      ></video>
      <b-button 
        class='go-back' type="is-primary"
        v-on:click="backPress()"
      >
        Go Back
      </b-button>

      <p id="cam-error" v-show="cameraError">{{ cameraError }}</p>
      <p id="scanstamp">{{ scanstamp }}</p> 
      <p id="status">{{ scanStatus }}</p> 
    </div>

    <div
      id="obscurer"
      v-bind:class="{visible: cameraOn}"
    ></div>

    <EditInlineMode 
      id="program"
      title="Program"
      v-model="name"
      ref="nameEdit"
      v-on:mode-change="changeNameMode"
      :mode="nameMode"
    />

    <EditInlineMode
      id="title"
      title="Window Title"
      v-model="programName"
      ref="programEdit"
      v-on:mode-change="changeProgramMode"
      :mode="programMode"
    />

    <button
      id="barcode-wrapper"
      v-on:click="turnOnCamera()"
      v-bind:class="{visible: !cameraOn}"
    >
      <VueBarcode
        :value="barcodeValue" :display-value="false"
        :height="32" :width="barcodeWidth"
        id="barcode"
      >
        Show this if the rendering fails.
      </VueBarcode>
    </button>

    <b-field grouped group-multiline class="allowance-wrapper">
      <div class="control">
        <b-taglist attached>
          <b-tag size="is-medium" type="is-dark">daily</b-tag>
          <b-tag size="is-medium" type="is-info" class="tag">
            {{dailyAllowance}}
          </b-tag>
        </b-taglist>
      </div>

      <div class="control">
        <b-taglist attached>
          <b-tag size="is-medium" type="is-dark">max</b-tag>
          <b-tag size="is-medium" type="is-info" class="tag">
            {{maxAllowance}}
          </b-tag>
        </b-taglist>
      </div>
    </b-field>
      
    <input
      id="duration"
      class="text-input"
      v-model="blockDuration"
      v-bind:class = "{
        invalid: inputInvalid
      }"
    />
    <p id="duration-label">Block duration (seconds)</p>

    <b-progress
      id="progress" :value="progressPercentage"
      size="is-medium" show-value
    >
      <span> {{ progressMessage }} </span>
    </b-progress>

    <b-checkbox-button
      v-model="checkboxGroup"
      :value="trackActiveUsage"
      :disabled="!enableAllowance"
      native-value="trackActiveUsage"
      @input="changeCheckbox"
      id="usage-checkbox"
      type="is-info"
    >
      <span 
        v-bind:class = "{ selected: trackActive }"
        class="label"
      >
        Only track active usage
      </span>
    </b-checkbox-button>
  </div>
</template>

<script>
  import './modes/HighlightModes.js'
  import EditInlineMode from './EditInlineMode'
  // require styles
  import Misc from '@/misc.js'
  import RemoteRule from './RemoteRule'
  // import { setTimeout } from 'timers'
  import VueBarcode from 'vue-barcode'
  import moment from 'moment'
  import jsQR from 'jsqr'
  import { parseScanPayload } from './scanPayload'

  const ACTIVE_USAGE = 'trackActiveUsage'

  // how often a frame is decoded, and how long the same code is ignored after
  // it was read (a camera keeps seeing the same QR code for as long as it is
  // held up, and re-submitting it only produces "Timestamp replay error")
  const SCAN_INTERVAL_MS = 120
  const SCAN_REPEAT_MS = 3000

  export default {
    name: 'task-rule-detail',
    RULE_TYPE: RemoteRule.RULE_TYPE,

    data: () => ({
      barcodeWidth: 3,
      cameraOn: false,
      cameraStream: null,
      cameraError: '',
      scanLoopId: null,
      lastScanContent: null,
      lastDetectedAt: 0,

      dailyAllowance: 600,
      maxAllowance: 7200,
      enableAllowance: false,
      trackActiveUsage: false,

      checkboxGroup: [],
      allowanceLeft: 0,
      barcodeValue: 'test',

      isDestroyed: false,
      ruleSavable: false,
      ruleValid: false,

      scanStatus: '',
      scanstamp: '',

      name: '',
      nameMode: RemoteRule.nameTypes.text,
      programName: '',
      programMode: RemoteRule.nameTypes.text,
      blockDuration: 300,
      hasChanged: false
    }),

    computed: {
      savable () {
        return this.ruleSavable || this.baseSavable
      },

      trackActive () {
        return this.checkboxGroup.indexOf(ACTIVE_USAGE) > -1
      },

      blocks () {
        return JSON.stringify(this.$store.getters.blockAllowances)
      },

      progressPercentage () {
        if (this.rule === null) { return 0 }

        const maxAllowance = this.rule.maxAllowance
        return 100 * this.allowanceLeft / maxAllowance
      },

      progressMessage () {
        if (this.rule === null) { return 'loading...' }
        const allowanceLeft = Number.parseInt(this.allowanceLeft)
        const maxAllowance = this.rule.maxAllowance
        // console.log('MAX ALLOWANCE', maxAllowance)
        return `${allowanceLeft} / ${maxAllowance}`
      },

      allowanceStatus () {
        if (this.enableAllowance) {
          return 'Allowance enabled'
        } else {
          return 'Allowance disabled'
        }
      },

      inputInvalid () {
        return !this.validDuration()
      },

      allowanceInvalid () {
        return (
          this.dailyAllowance > this.maxAllowance
        )
      },
      dailyInvalid () {
        return (
          !this.validDuration(this.dailyAllowance) ||
          this.dailyAllowance <= 0 ||
          this.allowanceInvalid
        )
      },
      maxInvalid () {
        return (
          !this.validDuration(this.maxAllowance) ||
          this.maxAllowance <= 0 ||
          this.allowanceInvalid
        )
      },

      nameInputValid () {
        return this.inputValid(this.name, this.nameMode)
      },
      programInputValid () {
        return this.inputValid(this.programName, this.programMode)
      }
    },

    beforeDestroy () {
      this.isDestroyed = true
      this.stopCamera()
    },

    created () {},

    mounted () {
      const self = this
      self.loadRule(self.rule);

      (async () => {
        while (!self.isDestroyed) {
          const ruleID = self.rule.getID()
          self.allowanceLeft = self.$store.getters.getAllowanceLeft(ruleID)
          await Misc.sleepAsync(250)
        }
      })()
    },

    methods: {
      backPress () {
        this.stopCamera()
        this.cameraOn = false
        this.cameraError = ''
        this.scanStatus = ''
        this.scanstamp = ''
      },

      setScanStamp () {
        const self = this
        const date = new Date()
        self.scanstamp = moment(date).format(
          'YYYY-MM-DD HH:mm:ss'
        )
      },

      async turnOnCamera () {
        const self = this
        if (self.cameraOn) { return }

        self.cameraOn = true
        self.cameraError = ''
        self.scanStatus = ''
        self.scanstamp = ''

        try {
          const stream = await self.openCameraStream()

          // the user may have pressed "go back" while we were waiting for the
          // device, in which case the stream must not be kept alive behind a
          // closed view
          if (!self.cameraOn || self.isDestroyed) {
            stream.getTracks().forEach(track => track.stop())
            return
          }

          self.cameraStream = stream
          const video = self.$refs.camera
          video.srcObject = stream
          await video.play()

          if (!self.cameraOn || self.isDestroyed) {
            self.stopCamera()
            return
          }

          self.startScanLoop()
        } catch (err) {
          console.error('[camera] unable to start', err)
          self.cameraError = self.describeCameraError(err)
          self.stopCamera()
        }
      },

      async openCameraStream () {
        // desktop webcams usually can not satisfy facingMode, so fall back to
        // any camera the system reports
        try {
          return navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: 'environment' } }
          })
        } catch (err) {
          const name = err && err.name
          if (name === 'OverconstrainedError' || name === 'NotFoundError') {
            return navigator.mediaDevices.getUserMedia({
              audio: false,
              video: true
            })
          }
          throw err
        }
      },

      describeCameraError (err) {
        const name = (err && err.name) || 'Error'
        const message = (err && err.message) || String(err)

        if (name === 'NotAllowedError' || name === 'SecurityError') {
          return 'Camera access denied'
        }
        if (name === 'NotFoundError' || name === 'OverconstrainedError') {
          return 'No camera found'
        }
        if (name === 'NotReadableError') {
          return 'Camera is in use by another application'
        }
        return `Unable to start camera (${name}: ${message})`
      },

      stopCamera () {
        this.stopScanLoop()

        const stream = this.cameraStream
        if (stream) {
          stream.getTracks().forEach(track => track.stop())
          this.cameraStream = null
        }

        const video = this.$refs.camera
        if (video) {
          video.pause()
          video.srcObject = null
          video.removeAttribute('src')
          video.load()
        }
      },

      startScanLoop () {
        this.stopScanLoop()

        const tick = () => {
          if (this.isDestroyed || !this.cameraOn) { return }
          this.scanLoopId = window.requestAnimationFrame(tick)
          this.scanTick()
        }

        this.scanLoopId = window.requestAnimationFrame(tick)
      },

      stopScanLoop () {
        if (this.scanLoopId !== null && this.scanLoopId !== undefined) {
          window.cancelAnimationFrame(this.scanLoopId)
        }
        this.scanLoopId = null
      },

      scanTick () {
        const now = (new Date()).getTime()
        if (now - this.lastDetectedAt < SCAN_INTERVAL_MS) { return }

        const video = this.$refs.camera
        if (!video || video.readyState < 2 || !video.videoWidth) { return }

        const content = this.decodeFrame(video)
        if (content !== null) {
          this.handleScanContent(content)
        }
      },

      decodeFrame (video) {
        const width = video.videoWidth
        const height = video.videoHeight

        if (!this.scanCanvas) {
          this.scanCanvas = document.createElement('canvas')
        }

        const canvas = this.scanCanvas
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width
          canvas.height = height
        }

        const context = canvas.getContext('2d', { willReadFrequently: true })
        context.drawImage(video, 0, 0, width, height)

        const image = context.getImageData(0, 0, width, height)
        const result = jsQR(image.data, width, height, {
          inversionAttempts: 'dontInvert'
        })

        if (!result || !result.data) { return null }
        return result.data
      },

      async handleScanContent (content) {
        const self = this
        const now = (new Date()).getTime()

        if (
          (content === self.lastScanContent) &&
          ((now - self.lastDetectedAt) < SCAN_REPEAT_MS)
        ) {
          return
        }

        self.lastScanContent = content
        self.lastDetectedAt = now
        self.setScanStamp()

        const payload = parseScanPayload(content)
        if (!payload.ok) {
          self.scanStatus = payload.error
          return
        }

        if (!(self.rule instanceof RemoteRule)) {
          const ruleID = self.rule === null ? 'null' : self.rule.getID()
          self.scanStatus = `BAD RULE ${ruleID}`
          return
        }

        if (!self.rule.saved) {
          self.scanStatus = `RULE NOT SAVED ${self.rule.getID()}`
          return
        }

        const [valid, reason] = await self.$store.dispatch(
          'addRemoteAllowance', {
            amount: payload.minutes * 60,
            timestamp: payload.stamp,
            rule: self.rule
          }
        )

        self.scanStatus = reason
        console.log('SCAN VALID', valid, reason)
      },

      onEnableAllowanceChange (value) {
        if (!value) {
          this.checkboxGroup = []
        }
      },

      inputValid (value, mode) {
        let test = true

        if (mode === 'regex') {
          try {
            value = new RegExp(value)
            // console.log('VALUD OK REGEX')
          } catch (err) {
            if (err.name !== 'SyntaxError') {
              throw err
            } else {
              test = false
            }
          }
        }

        return test
      },

      changeCheckbox (value) {
        this.updateSavable()
      },

      validDuration (value) {
        if (value === undefined) {
          value = this.blockDuration
        }

        const match = String(value).match(/^[0-9]+$/)
        return match !== null
      },

      changeNameMode (nameMode) {
        this.nameMode = nameMode
        // console.log('CGNAGEMODE N', nameMode)
        this.updateSavable()
      },
      changeProgramMode (programMode) {
        this.programMode = programMode
        // console.log('CGNAGEMODE P', programMode)
        this.updateSavable()
      },

      loadRule (rule) {
        if (rule === null) {
          // console.log('NULL RULE')
          return
        }

        // console.log('LOAD RULE', rule)

        this.name = rule.name
        this.nameMode = rule.nameType
        this.programName = rule.programName
        this.programMode = rule.programType
        this.blockDuration = rule.blockDuration

        this.trackActiveUsage = rule.onlyActiveUsage
        this.dailyAllowance = rule.dailyAllowance
        this.maxAllowance = rule.maxAllowance
        this.enableAllowance = rule.enableAllowance
        this.rule = rule

        if (rule.secret === null) {
          this.barcodeValue = rule.makeSecret()
        } else {
          this.barcodeValue = rule.secret
        }

        this.checkboxGroup = []
        if (this.trackActiveUsage) {
          this.checkboxGroup.push(ACTIVE_USAGE)
        }

        this.$refs.nameEdit.$forceUpdate()
        this.$refs.programEdit.$forceUpdate()
      },

      async saveRule () {
        const changedAllowance = this.rule.hasChanged({
          dailyAllowance: this.dailyAllowance,
          enableAllowance: this.enableAllowance,
          maxAllowance: this.maxAllowance
        })

        // we have to check if the allowance has been changed
        // BEFORE saving the allowance, otherwise, changeAllowance
        // will always return false

        // console.log('CHANGED ALLOWANCE', changedAllowance)
        this.rule.setName(this.name, this.nameMode)
        this.rule.setProgram(this.programName, this.programMode)
        this.rule.setBlockDuration(this.blockDuration)

        this.rule.setOnlyActiveUsage(this.trackActive)
        this.rule.setEnableAllowance(this.enableAllowance)
        this.rule.setDailyAllowance(parseInt(this.dailyAllowance))
        this.rule.setMaxAllowance(parseInt(this.maxAllowance))
        this.rule.setSecretCode(this.barcodeValue)
        this.updateSavable()

        if (changedAllowance) {
          console.log('RESET ALLOWANCE', this.rule.getID())
          this.$store.commit('resetAllowance', this.rule)
        } else if (!this.rule.saved) {
          console.log('REGGG ALLOWANCE', this.rule.getID())
          this.$store.commit('resetAllowance', this.rule)
        }
      },

      updateSavable () {
        const self = this
        let hasChanged = false

        if (self.rule instanceof RemoteRule) {
          // console.log('SELFRULE', self.rule)
          const newRuleInfo = {
            name: self.name,
            nameType: self.nameMode,
            programName: self.programName,
            programType: self.programMode,
            blockDuration: parseInt(self.blockDuration),

            onlyActiveUsage: self.trackActive,
            enableAllowance: self.enableAllowance,
            dailyAllowance: parseInt(self.dailyAllowance),
            maxAllowance: parseInt(self.maxAllowance),

            secret: self.barcodeValue
          }

          // console.log('RINFO', newRuleInfo)
          hasChanged = self.rule.hasChanged(newRuleInfo)
        }

        self.ruleValid = (
          self.validDuration() &&
          self.nameInputValid &&
          self.programInputValid
        )

        self.ruleSavable = hasChanged && self.ruleValid
        Misc.assert(typeof self.ruleSavable === 'boolean')
        this.$emit('savableUpdate', self.ruleSavable, self.ruleValid)
      }
    },

    watch: {
      rule (newRule, oldRule) {
        // console.log('RDETAIL', newRule)
        this.loadRule(newRule)
        this.updateSavable()
      },

      name () { this.updateSavable() },
      programName () { this.updateSavable() },
      blockDuration () { this.updateSavable() },
      enableAllowance () { this.updateSavable() },
      dailyAllowance () { this.updateSavable() },
      maxAllowance () { this.updateSavable() }
    },

    components: {
      EditInlineMode,
      VueBarcode
    },

    props: {
      baseSavable: {
        type: Boolean,
        default: false
      },
      rule: {
        type: null,
        default: null
      }
    }
  }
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
