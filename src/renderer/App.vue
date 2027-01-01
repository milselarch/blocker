<template>
  <div id="app">
    <BlockView
      @on-state="onStateChange"
      @block-progress="onBlockProgress"
      :allow-visible="allowBlock"
      class="blocked"
    />

    <div id="content" :class="{ padded: blockState !== BLOCK_STATES.unblocked }">
      <div class="tabs is-centered is-boxed tabs-block">
        <ul>
          <li
            v-for="(tabName, index) in tabNames"
            :key="tabName"
            :class="{ 'is-active': tabIndex === index }"
            class="main-tab-item"
          >
            <a @click="onTabChange(index)">
              <div class="tab-wrapper">
                <span class="tab-head-name">{{ tabName }}</span>
                <font-awesome-icon :icon="tabs[tabName].icon" class="icon alt" />
              </div>
            </a>
          </li>
        </ul>
      </div>

      <!-- one view per tab, all kept mounted: the views poll the store in
           their own loops, so unmounting them on tab changes would stop them -->
      <router-view
        v-for="tabName in tabNames"
        :key="tabName"
        :name="tabName"
        class="tab-content"
        v-show="tabViewName === tabName"
        @new-rule="addNewRule"
      />

      <ToastHost />
    </div>

    <div id="progress" :class="{ invisible: blockState === BLOCK_STATES.unblocked }">
      <div
        class="progress-fill"
        :style="{ 'flex-basis': (100 * blockProgress) + '%' }"
        :class="{ depleting: blockState === BLOCK_STATES.allowing }"
      ></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import BlockView from '@/components/BlockView.vue'
import ToastHost from '@/components/ui/ToastHost.vue'
import Misc from '@/misc'
import BLOCK_STATES from '@/components/blockStates'
import type { BlockState } from '@/components/blockStates'
import type TaskRule from '@/components/rules/TaskRule'

const store = useStore()

const TABS: Record<string, { icon: string }> = {
  Programs: { icon: 'window-restore' },
  Rules: { icon: 'shield-alt' },
  Settings: { icon: 'cog' }
}

const tabNames = Object.keys(TABS)
const tabs = TABS

const blockProgress = ref(0)
const blockState = ref<BlockState>('unblocked')
const allowBlock = ref(true)
const tabViewName = ref(tabNames[0])
const tabIndex = ref(0)

let destroyed = false

function onBlockProgress (progress: number): void {
  blockProgress.value = progress
}

function onStateChange (state: BlockState): void {
  blockState.value = state
}

function onTabChange (tabNo: number): void {
  tabIndex.value = tabNo
  tabViewName.value = tabNames[tabNo]
}

function addNewRule (newRule: TaskRule): void {
  tabIndex.value = tabNames.indexOf('Rules')
  tabViewName.value = 'Rules'
  void newRule
}

onMounted(async () => {
  await store.dispatch('onStart')

  while (!destroyed) {
    await store.dispatch('updateUnlocks')
    await store.dispatch('updater')
    await Misc.sleepAsync(250)
  }
})

onBeforeUnmount(() => { destroyed = true })
</script>

<style lang="scss">
  // Import Bulma's core
  @import "~bulma/sass/utilities/_all";
  @import "@/assets/scss/vars.scss";
  // Setup $colors to use as bulsma classes (e.g. 'is-twitter')
  $colors: (
    "white": ($white, $black),
    "black": ($black, $white),
    "light": ($light, $light-invert),
    "dark": ($dark, $dark-invert),
    "primary": ($primary, $primary-invert),
    "info": ($info, $info-invert),
    "success": ($success, $success-invert),
    "warning": ($warning, $warning-invert),
    "danger": ($danger, $danger-invert),
    "twitter": ($twitter, $twitter-invert)
  );

  // Import Bulma and buefy's stylesheet. buefy itself is vendored under
  // assets/scss/buefy (see the README there): the package is Vue 2 only and
  // cannot be installed next to vue 3.
  @import "~bulma";
  @import "@/assets/scss/buefy/buefy";

  $progBarHeight: 8px;

  html {
    overflow-y: auto !important;
  }

  .dropdown.is-mobile-modal > .dropdown-menu {
    z-index: 5000 !important;
  }

  div.dropdown {
    & > .background {
      z-index: 400;
    }
  }

  .timepicker {
    & div.field {
      & > label.label {
        font-family: 'Abel';
        /* font-weight: 300; */
        padding-bottom: 0.5rem;
        background-color: #555;
        padding-left: 0.5rem !important;
        color: white;
        padding: 0.3rem;
        margin-bottom: 0;
      }

      & div.dropdown-trigger > div > input {
        border: 2px solid #555;
        border-radius: 0px;
        font-family: 'Staatliches';
        color: #666;
      }
    }
  }

  div#app {
    & > div#content {
      flex-grow: 1;
      display: flex;
      flex-direction: column;
      height: 100vh;

      & > div.tabs {
        flex-shrink: 0;
      }

      &.padded {
        padding-bottom: $progBarHeight;
      } &:not(.padded) {
        padding-bottom: 0px;
      }

      & .blocked {
        width: 100%;
        height: 100%;
        position: relative;
        background-color: white;
        opacity: 0.9;
        z-index: 100;
      }
    }

    & > div#progress {
      height: $progBarHeight;
      background-color:#dcdfe6;
      position: fixed;
      bottom: 0px;
      float: bottom;

      z-index: 300;
      width: -webkit-fill-available;
      justify-content: space-between;

      &.invisible {
        display: none;
        height: 0px;
      } &:not(.invisible) {
        display: flex;
        flex-direction: row;
      }

      & div.progress-fill {
        color: red;
        background-color: #58B7FF;
        transition: all 0.3s ease-out;
        &.depleting {
          background-color: $warning;
        }
      }
      & div.progress-background {
        flex-basis: auto;
        background-color: #DDD;
        flex-grow: 1;
      }
    }
  }

  .tabs-block {
    padding-top: 0.5rem;
    margin-bottom: 0px !important;
  }

  span.tab-head-name {
    display: flex;
    align-self: stretch;
    font-family: "Staatliches";
    
  }

  .tab-content {
    overflow-y: auto;
    padding-top: 2rem;
    padding-bottom: 2rem;
    padding-right: 3rem;
    padding-left: 3rem;
  }

  div.tab-wrapper {
    display: flex;
    align-self: stretch;
  }

  /*
  div.b-tabs > nav.tabs > ul > li > a {
    border-radius: 0px !important;
  }
  */

  section.tab-content {
    overflow-y: auto;
    padding: 0px !important;
  }

  ::-webkit-scrollbar {
    width: 0.5rem;
    height: 0.5rem;
  }
  ::-webkit-scrollbar-track {
    background-color: transparent;
    border-radius: 0px;
  }
  ::-webkit-scrollbar-thumb {
    border-radius: 0px;
    background-color: #EEE; /* #475669 */
  }
  ::-webkit-scrollbar-thumb:hover {
    background-color: #BBB; /*#475669; */
  }
  ::-webkit-scrollbar-thumb:active {
    background-color: #475669; /*#475669; */
  }

  * {
    font-family: 'Abel', sans-serif;
  }

  @font-face {
    font-family: "Ubuntu Mono";
    src:
      url("./assets/fonts/UbuntuMono-R.ttf") format("truetype");
      /* Add other formats as you see fit */
  }

  @font-face {
    font-family: "Inconsolata";
    src:
      url("./assets/fonts/Inconsolata-Regular.ttf") format("truetype");
      /* Add other formats as you see fit */
  }

  @font-face {
    font-family: "Abel";
    src:
      url("./assets/fonts/Abel-Regular.ttf") format("truetype");
      /* Add other formats as you see fit */
  }

  @font-face {
    font-family: "Staatliches";
    src:
      url("./assets/fonts/Staatliches-Regular.ttf") format("truetype");
      /* Add other formats as you see fit */
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
</style>
