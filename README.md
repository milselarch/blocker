# desktop blocker

> Desktop productivity app with features like pomodoro timer + application bans and / or time limits. Made using electron-vue.

![Screenshot from 2022-05-11 23-37-34](https://user-images.githubusercontent.com/11241733/167890422-a2a6def4-1701-4e04-a381-7a3a0281aa67.png)

![Screenshot from 2022-05-04 02-09-09](https://user-images.githubusercontent.com/11241733/166515782-62f7d6ac-268e-4198-89c9-68488d22ed72.png)

![Screenshot from 2022-05-04 02-01-29](https://user-images.githubusercontent.com/11241733/166514840-c702841b-9e1e-4007-8987-4d8f81106b11.png)

![Screenshot from 2022-05-11 23-36-57](https://user-images.githubusercontent.com/11241733/167890463-5919ea74-ca64-46e3-8b92-43e0bf96416d.png)

Built and tested on node v26.15.1 (see `.nvmrc`).

#### Build Setup

``` bash
# install dependencies (node >= 26)
npm install

# serve with hot reload at localhost:9080
npm run dev

# build electron application for production for current operating system
npm run build

# build electron application for production for linux and windows
npm run package-all

# run lint + unit tests
npm test

# run the end to end / render smoke tests (needs a display, or xvfb)
npm run e2e

# lint all JS/Vue component files in `src/`
npm run lint
```

#### Toolchain

| tool | version | notes |
| --- | --- | --- |
| node | 26.15.1 | `engines.node` is `>=26.0.0` |
| electron | 45.x | renderer still runs with `nodeIntegration` (the app scans processes from the renderer) and uses `@electron/remote` |
| webpack | 5.x | webpack 4 can no longer hash modules on node 17+ (OpenSSL 3 removed `md4`) |
| babel | 7.x | `babel.config.js` targets the Electron 45 runtimes (node 24 / chrome 156) |
| vue | 2.6.14 | pinned together with buefy / bulma / sass so the compiled stylesheet is unchanged |

The UI dependency versions (vue, buefy, bulma, sass, fortawesome, codemirror, moment)
are pinned to the versions from the previous lockfile on purpose: upgrading them changes
the compiled CSS and therefore the look of the application.

---

This project was generated with [electron-vue](https://github.com/SimulatedGREG/electron-vue)@[8fae476](https://github.com/SimulatedGREG/electron-vue/tree/8fae4763e9d225d3691b627e83b9e09b56f6c935) using [vue-cli](https://github.com/vuejs/vue-cli). Documentation about the original structure can be found [here](https://simulatedgreg.gitbooks.io/electron-vue/content/index.html).
