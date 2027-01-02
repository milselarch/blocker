import { createApp } from 'vue'
import axios from 'axios'

// buefy 3's stylesheet (bundles bulma 1.x). Loaded first so that the app's own
// styles below can override it. Only the CSS is used — the widgets live in
// components/ui/ and share buefy's class names.
import 'buefy/dist/css/buefy.css'

import { library } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { fas } from '@fortawesome/free-solid-svg-icons'

import App from './App.vue'
import router from './router'
import store from './store'

library.add(fas)

const app = createApp(App)

app.component('font-awesome-icon', FontAwesomeIcon)
app.config.globalProperties.$http = axios

app.use(store)
app.use(router)
app.mount('#app')
