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
  // buefy 3's stylesheet (which bundles bulma 1.x) is imported from main.ts.
  // Bulma 1 themes itself through CSS custom properties, so the palette from
  // assets/scss/vars.scss is applied here instead of through SCSS variables.
  @import "@/assets/scss/vars.scss";

  :root {
    // theme colours from assets/scss/vars.scss — bulma 1 derives the light/dark
    // shades from the h/s/l triplets, so the hue/sat/light vars have to be set
    --bulma-primary-h: 224deg;
    --bulma-primary-s: 100%;
    --bulma-primary-l: 62%;
    --bulma-primary-rgb: 61, 113, 255;
    --bulma-primary: #3d71ff;
    --bulma-primary-invert: #fff;
    --bulma-primary-invert-l: 100%;
    --bulma-primary-on-scheme-l: 62%;

    --bulma-link-h: 224deg;
    --bulma-link-s: 100%;
    --bulma-link-l: 62%;
    --bulma-link-rgb: 61, 113, 255;
    --bulma-link: #3d71ff;
    --bulma-link-invert: #fff;
    --bulma-link-invert-l: 100%;
    --bulma-link-on-scheme-l: 62%;

    --bulma-info-h: 204deg;
    --bulma-info-s: 86%;
    --bulma-info-l: 53%;
    --bulma-info-rgb: 32, 156, 238;
    --bulma-info: #209cee;
    --bulma-info-invert: #fff;
    --bulma-info-invert-l: 100%;

    --bulma-success-h: 141deg;
    --bulma-success-s: 71%;
    --bulma-success-l: 48%;
    --bulma-success-rgb: 35, 209, 96;
    --bulma-success: #23d160;
    --bulma-success-invert: #fff;
    --bulma-success-invert-l: 100%;

    // vars.scss: $warning #F7BA2A / $danger #FF4949
    --bulma-warning-h: 42deg;
    --bulma-warning-s: 93%;
    --bulma-warning-l: 57%;
    --bulma-warning-rgb: 247, 186, 42;
    --bulma-warning: #f7ba2a;
    --bulma-warning-invert: rgba(0, 0, 0, 0.7);
    --bulma-warning-invert-l: 21%;

    --bulma-danger-h: 0deg;
    --bulma-danger-s: 100%;
    --bulma-danger-l: 64%;
    --bulma-danger-rgb: 255, 73, 73;
    --bulma-danger: #ff4949;
    --bulma-danger-invert: #fff;
    --bulma-danger-invert-l: 100%;

    --bulma-dark-h: 0deg;
    --bulma-dark-s: 0%;
    --bulma-dark-l: 21%;
    --bulma-dark-invert: #fff;
    --bulma-dark-invert-l: 96%;

    --bulma-light-h: 0deg;
    --bulma-light-s: 0%;
    --bulma-light-l: 96%;
    --bulma-light-invert: rgba(0, 0, 0, 0.7);
    --bulma-light-invert-l: 21%;

    // neutral greys (bulma 1 tints them blue with h221/s14%; bulma 0.7 was grey)
    --bulma-scheme-h: 0;
    --bulma-scheme-s: 0%;
    --bulma-grey-darker: #363636;
    --bulma-grey-dark: #4a4a4a;
    --bulma-grey: #7a7a7a;
    --bulma-grey-light: #b5b5b5;
    --bulma-grey-lighter: #dbdbdb;

    // bulma 0.7's $family-primary — controls used the system stack, not Abel
    --bulma-family-primary: BlinkMacSystemFont, -apple-system, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", Helvetica, Arial, sans-serif;

    // bulma 0.7's $shadow (dropdown content, cards, ...)
    --bulma-shadow: 0 2px 3px rgba(10, 10, 10, 0.1), 0 0 0 1px rgba(10, 10, 10, 0.1);

    // body text: bulma 0.7's #4a4a4a / #363636
    --bulma-text-h: 0deg;
    --bulma-text-s: 0%;
    --bulma-text-l: 29%;
    --bulma-text-rgb: 74, 74, 74;
    --bulma-body-color: #4a4a4a;
    --bulma-text-strong: #363636;

    // bulma 0.7 geometry: 4px radius, #dbdbdb borders, 2.25em controls with
    // the original padding, regular weight buttons and bold labels
    --bulma-radius: 4px;
    --bulma-radius-small: 2px;
    --bulma-radius-medium: 4px;
    --bulma-radius-large: 6px;
    --bulma-border: #dbdbdb;
    --bulma-border-weak: #dbdbdb;
    --bulma-hr-background-color: #dbdbdb;

    --bulma-control-height: 2.25em;
    --bulma-control-padding-vertical: calc(0.375em - 1px);
    --bulma-control-padding-horizontal: calc(0.625em - 1px);
    --bulma-button-weight: 400;
    --bulma-label-weight: 700;
    --bulma-weight-medium: 400;
  }

  // bulma 1 declares the button padding on `.button` itself (so a :root
  // override is not enough) and derives the height from it; bulma 0.7's control
  // mixin used a fixed 2.25em height (relative to the button's own font size)
  // and `calc(0.375em - 1px) 0.75em` padding.
  .button {
    height: var(--bulma-control-height);
    --bulma-button-padding-vertical: calc(0.375em - 1px);
    --bulma-button-padding-horizontal: 0.75em;
  }

  // bulma 0.7 set an explicit root font size; without it chromium falls back to
  // its 13px "monospace" default inside CodeMirror
  html {
    font-size: 16px;
  }

  // the progress label sat on top of the bar in white, bulma 1 makes it dark
  .progress-wrapper .progress-value {
    color: #fff;
  }

  // buefy 0.8 packed the header label and its sort icon together; buefy 3 spreads
  // them apart with space-between
  .b-table .table th .th-wrap {
    justify-content: flex-start;
  }

  .b-table .table th .th-wrap.is-numeric {
    width: auto;
  }

  // buefy 0.8's checkbox/switch rows had a tighter line height
  .b-checkbox {
    line-height: 1.25;
  }

  // bulma 0.7's inset shadow was slightly darker
  .input {
    box-shadow: inset 0 0.0625em 0.125em rgba(10, 10, 10, 0.1);
  }

  // buefy 0.8 gave the checkbox/switch labels 8px of spacing, not 9px
  .b-checkbox.checkbox .control-label,
  .switch:not(.has-left-label) .control-label {
    padding-inline-start: 0.5em;
  }

  // buefy 0.8 outlined the (unchecked) checkbox with $grey
  .b-checkbox.checkbox input[type=checkbox] + .check {
    border-color: #7a7a7a;
  }

  // <button> elements keep the system font stack (bulma 0.7 set it in its base
  // rule); labels that look like buttons stay on Abel
  button.button {
    font-family: var(--bulma-family-primary);
  }

  // the checkbox-button label had 0.75em horizontal padding and a 1px border
  .b-checkbox.checkbox.button {
    padding: calc(0.375em - 1px) 0.75em;
  }

  // labels were bold (700) in bulma 0.7, bulma 1 made them semibold
  .label {
    font-weight: 700;
  }

  // bulma 1 spaces .tags with `gap`; bulma 0.7 gave every tag a 0.5rem bottom
  // margin (which the surrounding .field relied on for its height)
  .tags > .tag {
    margin-bottom: 0.5rem;
  }

  .tags:last-child {
    margin-bottom: -0.5rem;
  }

  // bulma 1 declares --bulma-card-radius on `.card` itself (0.75rem = 12px)
  .card {
    --bulma-card-radius: var(--bulma-radius);
  }

  // buefy 3's clock face calc drops the parentheses
  // (`100% - indicator + padding * 2` instead of `100% - (indicator + padding * 2)`),
  // which makes the ring 20px too large and pushes the numbers out of place
  .b-clockpicker-body .b-clockpicker-face-outer-ring {
    height: calc(100% - var(--bulma-indicator-size) - var(--bulma-padding-inner) * 2);
    width: calc(100% - var(--bulma-indicator-size) - var(--bulma-padding-inner) * 2);
  }

  // buefy 3 paints the selected hour/minute/meridiem with --bulma-text on the
  // primary background; buefy 0.8 used white
  .b-clockpicker-body .b-clockpicker-btn:hover,
  .b-clockpicker-body .b-clockpicker-btn.active {
    color: #fff;
  }

  $progBarHeight: 8px;

  html {
    overflow-y: auto !important;
  }

  // the dropdown/clockpicker menu is drawn above the .background dim overlay.
  // buefy 3's own rule for the mobile modal (<= 1023px) is
  // `.dropdown.is-mobile-modal:not(.is-hoverable) > .dropdown-menu` (4 classes),
  // so the selector below has to beat that specificity.
  div.dropdown.is-mobile-modal:not(.is-hoverable) > .dropdown-menu {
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
