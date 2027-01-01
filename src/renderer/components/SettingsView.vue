<template>
  <div id="settings-view">
    <div id="holder">
      <div class="field">
        <div class="control has-icons-right is-clearfix">
          <input
            class="input"
            :type="passwordVisible ? 'text' : 'password'"
            autocomplete="on"
            placeholder="Protect rules with password"
            v-model="password"
          >
          <span
            class="icon is-right has-text-primary is-clickable"
            @click="passwordVisible = !passwordVisible"
          ><i class="fas fa-lg" :class="passwordVisible ? 'fa-eye-slash' : 'fa-eye'"></i></span>
        </div>
      </div>

      <button
        type="button"
        class="button pw-button is-danger is-fullwidth"
        :class="{ visible: !set }"
        :disabled="set || password.length === 0"
        @click="setPassword()"
      ><span>SET PASSWORD</span></button>

      <button
        type="button"
        class="button pw-button is-primary is-fullwidth"
        :class="{ visible: set }"
        @click="unsetPassword()"
      ><span>UNSET PASSWORD</span></button>

      <p id="hash">{{ hash }}</p>

      <div id="settings-box">
        <div class="field audio-controls has-addons">
          <button type="button" class="button audio-button is-primary" @click="toggleAudioPlayer()">
            <span><font-awesome-icon
              :icon="playAudio ? 'volume-down' : 'volume-mute'"
              class="volume-down-icon large icon alt"
            /></span>
          </button>

          <SliderInput
            v-model="audioLevel"
            :min="0"
            :max="100"
            @change="onAudioLevelUpdate"
          />
        </div>

        <CheckboxInput
          v-model="killMultiMonitor"
          :disabled="isPasswordSet"
        >
          Auto close when there's multiple monitors
        </CheckboxInput>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useStore } from 'vuex'
import { Howl } from 'howler'
import Misc from '@/misc'
import { toast } from '@/toast'
import CheckboxInput from '@/components/ui/CheckboxInput.vue'
import SliderInput from '@/components/ui/SliderInput.vue'

const store = useStore()

const password = ref('')
const passwordVisible = ref(false)
const killMultiMonitor = ref(false)
const audioLevel = ref(0)
const playAudio = ref(false)

const audio = new Howl({
  src: require('@/assets/sounds/analog-watch-alarm.mp3'),
  autoplay: false,
  loop: true,
  volume: 0
})

audio.play()

let destroyed = false

const hash = computed(() => {
  const passhash: string | false = store.getters.passhash
  return passhash === false ? 'Version 0.1.1' : passhash
})

const set = computed(() => store.getters.passhash !== false)

const isValidPassword = computed(() => {
  const passhash: string | false = store.getters.passhash
  return passhash === Misc.makeHash(password.value)
})

const isPasswordSet = computed(() => store.getters.hasPassword)

function toggleAudioPlayer (): void {
  playAudio.value = !playAudio.value
}

function setPassword (): void {
  store.dispatch('setPassword', password.value)
  password.value = ''
}

function unsetPassword (): void {
  if (isValidPassword.value) {
    store.dispatch('unsetPassword', password.value)
    password.value = ''
  } else {
    toast.open({
      duration: 500,
      message: 'Password is incorrect',
      position: 'is-bottom',
      type: 'is-warning'
    })
  }
}

function onAudioLevelUpdate (newAudioLevel: number): void {
  store.commit('setAudioLevel', newAudioLevel)
}

watch(killMultiMonitor, (newKill) => {
  if (store.getters.killMultiMonitor !== newKill) {
    store.commit('setMultipleMonitorKill', newKill)
  }
})

onMounted(async () => {
  audioLevel.value = store.getters.audioLevel
  killMultiMonitor.value = store.getters.killMultiMonitor

  while (!destroyed) {
    audio.volume(playAudio.value ? store.getters.audioLevel / 100 : 0)
    await Misc.sleepAsync(10)
  }
})

// the loop above is the only thing keeping the preview sound alive
onBeforeUnmount(() => { destroyed = true })
</script>

<style lang="scss" scoped>
@import "@/assets/scss/vars.scss";

div#holder {
  display: flex;
  flex-direction: column;
  width: 50%;
  margin: auto;

  & > .pw-button {
    font-family: 'Inconsolata';
    font-size: 1.2rem;
    font-weight: 700;
    margin-top: 0rem;

    &:not(.visible) {
      display: none;
    }
  }

  & > p {
    text-align: center;
    margin-top: 0.5rem;
    font-family: 'Inconsolata';
    font-weight: 700;
    word-break: break-all;
  }

  & > div#settings-box {
    margin-top: 2rem;

    & > .audio-controls {
      & > .audio-button {
        margin-right: 0.8rem;
      }
    }
  }
}
</style>
