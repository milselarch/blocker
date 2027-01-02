# desktop blocker

> Desktop productivity app with a pomodoro timer plus application bans and / or time limits.
> Built with Electron + Vue 2 (electron-vue).

![Screenshot from 2022-05-11 23-37-34](https://user-images.githubusercontent.com/11241733/167890422-a2a6def4-1701-4e04-a381-7a3a0281aa67.png)

![Screenshot from 2022-05-04 02-09-09](https://user-images.githubusercontent.com/11241733/166515782-62f7d6ac-268e-4198-89c9-68488d22ed72.png)

![Screenshot from 2022-05-04 02-01-29](https://user-images.githubusercontent.com/11241733/166514840-c702841b-9e1e-4007-8987-4d8f81106b11.png)

![Screenshot from 2022-05-11 23-36-57](https://user-images.githubusercontent.com/11241733/167890463-5919ea74-ca64-46e3-8b92-43e0bf96416d.png)

Features: pomodoro timer with configurable durations / breaks, block lists for
applications, time-of-day access rules, remote (QR code) allowances, daily allowances and
multi-monitor auto-close.

This is a **desktop application**, not a browser extension — there is no "load unpacked"
step. You either run it against the webpack dev server (`npm run dev`) or as a packaged
binary (`npm run build`). Both ways are described below.

---

## TL;DR

| I want to… | do this |
| --- | --- |
| run the app while developing (hot reload, DevTools) | `npm run dev` — an Electron window opens against the dev server on <http://localhost:9080> |
| run the production app | `npm run build`, then launch the artifact: `./build/linux-unpacked/blocker` (Linux), the `.AppImage`, `build/mac/blockerator.app` / `.dmg` (macOS), or the installed `blockerator` (Windows) |
| just get a runnable production build quickly | `npm run build:dir` → `./build/linux-unpacked/blocker` |
| run the tests | `npm test` (lint + unit), `npm run e2e` (renders the built app; needs a display) |

## Requirements

| | |
| --- | --- |
| Node.js | **26.x** — tested with `26.15.1` (see `.nvmrc` / `engines`) |
| npm | >= 11 |
| Display | a desktop session (X11 / Wayland). Headless machines can use `xvfb-run` |

Electron needs the usual Chromium runtime libraries on Linux. Most desktop distros already
have them; on a bare Debian/Ubuntu box or CI image:

```bash
sudo apt-get install -y \
  libnss3 libgtk-3-0 libgbm1 libasound2t64 libatk1.0-0 libatk-bridge2.0-0 \
  libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
  libpango-1.0-0 libcairo2 libx11-xcb1
# Ubuntu < 24.04: use libasound2 instead of libasound2t64
# headless CI: add xvfb
```

## Install

```bash
nvm use          # reads .nvmrc -> Node 26.15.1
npm ci           # install from the committed lockfile (or: npm install)
```

There are no native modules, so installation is portable. Electron's binary is downloaded
during install (or lazily on first run — `Downloading Electron binary...` is expected then;
`node node_modules/electron/install.js` pre-fetches it).

---

## Run the app in development — `npm run dev`

```bash
npm run dev
```

This starts three things:

1. a **webpack dev server** for the renderer on <http://localhost:9080> (with hot reload),
2. webpack in **watch mode** for the main process (`dist/electron/main.js`),
3. **Electron**, pointed at the dev server.

What you should see: an Electron window titled *blocker* with the tabs
**Programs / Rules / Settings**, plus a detached DevTools window (dev builds open it
automatically via `src/main/index.dev.js`).

- Renderer changes hot-reload; main-process changes restart Electron automatically.
- `Ctrl+C` stops the dev server and the app.
- The dev window is in "LIVE off" mode: it will not fullscreen / lock the screen, and
  closing the window quits the app.

Useful variations:

```bash
NO_SANDBOX=1 npm run dev   # force --no-sandbox (auto-detected anyway on Linux when
                           # node_modules/electron/dist/chrome-sandbox is not root/setuid)
xvfb-run -a npm run dev    # headless box: the app runs, but you cannot see the window
```

If you cannot see the window (headless machine), verify the app with `npm run e2e`
(see [Tests](#tests)) — it boots the real bundle and asserts that it renders.

Port `9080` is hard-coded in `.electron-vue/dev-runner.js`.

---

## Run a production build — `npm run build`

```bash
npm run build
```

This runs two steps:

1. `.electron-vue/build.js` → webpack bundles `main`, `preload` and `renderer` into
   `dist/electron/` (`main.js`, `preload.js`, `renderer.js`, `index.html`, fonts/media/static).
2. `electron-builder` → packages that bundle with Electron for the **current** OS, plus
   installers. Output goes to `build/`.

### Artifacts

| OS | output | how to run it |
| --- | --- | --- |
| Linux | `build/linux-unpacked/blocker` | `./build/linux-unpacked/blocker` |
| Linux | `build/blockerator-<version>.AppImage` | `chmod +x` it, then run it |
| macOS | `build/mac/blockerator.app` | `open build/mac/blockerator.app` |
| macOS | `build/blockerator-<version>.dmg` | open the dmg and drag the app out |
| macOS | `build/blockerator-<version>-mac.zip` | zipped `.app`, e.g. for distribution |
| Windows | `build/win-unpacked/blockerator.exe` | double-click it |
| Windows | `build/blockerator Setup <version>.exe` | run the NSIS installer |

The executable inside the unpacked folders is named after the package (`blocker` on Linux)
while installers/archives use the product name (`blockerator`).

On Linux only the **AppImage** is built by default — `snap` is deliberately not in
`build.linux.target` because it requires `snapcraft`. Add more targets there if you want
them, e.g. `"target": ["AppImage", "deb"]`.

`build/` is git-ignored (only `build/icons/` is tracked) and is the same directory
`electron-builder` reads the app icons from.

### Other build scripts

| script | what it does |
| --- | --- |
| `npm run build:dir` | bundles + **unpacked app only** (no installer) — the quickest way to run a production build, e.g. `./build/linux-unpacked/blocker` |
| `npm run build:linux` | same as `build`, but forces the Linux targets |
| `npm run build:clean` | empties `build/` (keeps `build/icons/`) |
| `npm run pack` | bundles only, into `dist/electron/` (no packaging) — also used by `npm run e2e` |
| `npm run package` | legacy packaging path via `@electron/packager` → `built-packages/blocker-<platform>-<arch>/` |
| `npm run package-all` | same, for all platforms supported by `@electron/packager` |

Running the unpacked Linux build as root, or in a container, needs the sandbox flag too:

```bash
./build/linux-unpacked/blocker --no-sandbox
```

> **Heads-up:** production builds run in **LIVE mode** by design — closing the window only
> minimizes it, and once a rule triggers the app goes fullscreen / always-on-top and can
> lock the screen. Try new rules in a dev build first. To quit a LIVE build use
> *File → Quit* in the app menu, or `pkill blocker` (Linux) / Task Manager (Windows).

Cross-platform packaging (dmg / NSIS installers) is done by `electron-builder` on the
matching OS; use CI matrix runners for that. Builds are unsigned unless you configure
code signing.

---

## Tests

```bash
npm test           # lint + typecheck + unit tests (no display needed)
npm run typecheck  # vue-tsc over every .ts and .vue file
npm run unit       # mocha unit tests only
npm run lint       # eslint over test/ and .electron-vue/ (see below)
npm run e2e        # build the bundles and boot the real app three times
```

TypeScript is checked by `vue-tsc`; eslint still runs over the plain-JS parts
(tests, build scripts) only, because the pinned `eslint@4` predates the TypeScript
parser. Moving eslint to v8/9 + `@typescript-eslint` is the obvious follow-up.

### Unit tests (`test/unit`)

162 tests, no display, no electron — they run in plain node with the electron
modules stubbed (`test/unit/bootstrap.js`, `test/unit/helpers/`):

| spec | covers |
| --- | --- |
| `rules.spec.js` | the four rule classes: validation, matching (text/wildcard/regex), time windows and overnight wrap, the pomodoro day cycle and its breaks, `jsonify`/`hasChanged` round trips, `RuleMaker` |
| `rule-persistence.spec.js` | the on-disk format (fixture in `test/unit/fixtures/persisted-state.json`): every stored rule rehydrates, round trips byte for byte, and unknown/old data is handled |
| `state-rules.spec.js` | adding/saving/removing rules, opt-in pomodoros, the old-state migration |
| `state-allowances.spec.js` | the allowance economy: accrual proportional to the daily budget, cap at `maxAllowance`, spending, reset and cleanup |
| `state-unlocks.spec.js` | unlock waits (driven by a frozen clock), unlocking after `lockTime`, stale waits of deleted rules |
| `state-remote.spec.js` | QR payload validation: replay, ±5 minute window, malformed payloads, monotonic timestamps |
| `state-checks.spec.js` | the block decisions (`checkBlockedTasks`, `checkTimeBlocked`, `checkPomodoroBlocked`) including allowance spending and idle-aware tracking |
| `state-settings.spec.js` | password hashing/verification, audio, multi-monitor, last usage bookkeeping |
| `tasks-store.spec.js` | the process list store and its behaviour when the scanner fails |
| `task-grabber.spec.js` / `tasky.spec.js` | `ps`/`tasklist` parsing, filtering of own processes and kernel threads, deduplication |
| `main-process.spec.js` | the electron shell: window options, preload path, dev vs. production loading, the permission handler, close/minimize and live mode |
| `preload.spec.js` | the `@electron/remote` shim and the dev `require()` fallback |
| `scan-payload.spec.js`, `misc.spec.js`, `enum.spec.js`, `block-states.spec.js` | the shared helpers |

### End to end tests (`test/e2e`)

Each spec boots the built app in a throwaway profile (`test/e2e/harness.js`), so
they need a display — `xvfb-run -a npm run e2e` on a headless machine:

- **Launch** — the window renders: title, tabs, process table, fonts, styles, screenshot.
- **Persistence** — rules seeded in `vuex.json` come back after a restart, render in
  the rules tab, keep their allowances and are written back to disk.
- **Blocking** — a real busy process is spawned, the app scans it, matches the stored
  rule and puts the block view in front of the user with the program listed.

The blocking spec needs a `ps` that understands `-wwxo` (procps, the default on
desktop Linux); without it the app simply reports an empty task list.

---

## Project layout

```
.electron-vue/               webpack configs + build / dev-server scripts
src/types/                   global + module type declarations
src/main/index.ts            Electron main process (window, permissions, remote setup)
src/main/preload.ts          renderer preload shim (legacy remote + dev module resolution)
src/main/index.dev.ts        dev-only entry (opens DevTools)
src/renderer/main.ts         createApp(): fonts, router, store, mount
src/renderer/App.vue         tab bar + block overlay wiring
src/renderer/components/     views (Task/Rules/Settings), BlockView, rule cards+details
src/renderer/components/ui/  the small buefy-style widget kit (Vue 3 rewrites)
src/renderer/components/rules/  rule classes (Base/Task/Time/Pomodoro/Remote), RuleMaker
src/renderer/store/          vuex 4 modules + persist.ts (vuex-electron replacement)
src/renderer/router/         vue-router 4 (hash history, three named views)
src/index.ejs                HTML template used by HtmlWebpackPlugin
static/                      files copied verbatim into the build (icons, sounds)
test/unit/                   mocha unit tests (162)
test/e2e/                    electron harness + launch / persistence / blocking specs
dist/electron/               webpack output (git-ignored)
build/                       electron-builder output + app icons (mostly git-ignored)
```

---

## Vue 3 / TypeScript port

The app was ported from Vue 2 (options API + buefy) to Vue 3
(`<script setup lang="ts">`, composition API) and TypeScript. What that means in
practice:

| before | after |
| --- | --- |
| Vue 2.6 options API | Vue 3.5 + composition API, every component in `<script setup lang="ts">` |
| Vuex 3 + `vuex-electron` | Vuex 4 modules in TS + `src/renderer/persist.ts`, which writes the *same* `userData/vuex.json` (`{ "state": { ... } }`) so existing rules load unchanged |
| vue-router 3 (`new Router`) | vue-router 4 (`createRouter` + `createWebHashHistory`), the three views are rendered at once and toggled with `v-show` so their polling loops keep running |
| buefy 0.8 (Vue 2 only) | **buefy 3.5** (Vue 3) for the stylesheet + `src/renderer/components/ui/` — `DataTable`, `LoadingOverlay`, `ProgressBar`, `SwitchToggle`, `SliderInput`, `CheckboxInput`, `CheckboxButton`, `DropdownMenu`, `TimePicker`, `Barcode`, `CodeEditor`, `ToastHost` |
| `vue-codemirror`, `vue-barcode` | thin wrappers around codeMirror 5 / JsBarcode (`ui/CodeEditor.vue`, `ui/Barcode.vue`) |
| `vue-electron`, `$http` | dropped (`$http` was unused) |
| plain JS + babel | TypeScript, checked by `vue-tsc --noEmit` (`npm run typecheck`) |
| `instascan` | `jsqr` + `getUserMedia` (instascan's `URL.createObjectURL(MediaStream)` no longer exists) |

Two details worth knowing when touching the build:

- vue is aliased to the **runtime-only** esm-bundler build (`vue/dist/vue.runtime.esm-bundler.js`);
  the full build pulls `@vue/compiler-*` and `@babel/parser` into the bundle (9.6 MB → 760 KB).
- `vue`, `vue-router` and `vuex` are **bundled** (whitelisted in
  `.electron-vue/webpack.renderer.config.js`). Everything else is externalised and
  resolved at runtime through the preload shim; if they were externalised too they
  would `require('vue')` from node_modules and end up with a second Vue copy, which
  silently breaks `provide`/`inject` (the router views rendered nothing).

Two gotchas found while matching the pre-port UI pixel for pixel:

- `<font-awesome-icon :icon="stringName">` does **not** re-resolve when the prop
  changes in `@fortawesome/vue-fontawesome` 3 — it keeps painting the first icon.
  Icons whose name is dynamic carry `:key="iconName"` so Vue remounts them (see
  `rules/RuleDetail.vue`).
- `RuleDetail` mirrors the Vue 2 state machine exactly: `locked` is a local flag that
  starts `true` and only follows the rule once one is selected, and `isLocked` is
  `null` (not `false`) when there is no rule. `TaskRuleDetail` / `RemoteRuleDetail`
  keep the active rule in a `shallowRef` so the allowance progress computeds update
  when the rule arrives.

The port was verified against the Vue 2 build with a DOM + pixel diff of every tab
and of all four rule-detail panes (Programs, Rules-empty, Settings, the details and
the add-rule dropdown come out byte-identical); `test/unit` and `test/e2e` cover the
behaviour behind them.

---

## Toolchain

| tool | version | notes |
| --- | --- | --- |
| node | 26.15.1 | `engines.node` is `>=26.0.0` |
| electron | 45.x | renderer runs with `nodeIntegration` (the app scans processes from the renderer) and uses `@electron/remote` |
| webpack | 5.x | webpack 4 cannot hash modules on Node 17+ (OpenSSL 3 removed `md4`) |
| babel | 7.x | `babel.config.js` targets Electron 45's runtimes (node 24 / chrome 156) and strips TypeScript for webpack *and* the mocha tests |
| typescript | 5.9 | types only; babel does the transforming, `vue-tsc` does the checking |
| vue | 3.5 | composition API, runtime-only bundle |
| vuex / vue-router | 4.x | vue-router uses hash history |
| buefy | 3.5.0 | Vue 3 build, used through `import 'buefy/dist/css/buefy.css'` in `main.ts` (it bundles bulma 1.0.4) |
| sass | 1.43.4 | only compiles the components' own SCSS (`assets/scss/vars.scss`, SFC styles) |

`sass` stays pinned, and `overrides` in `package.json` pins the patched transitive dev
dependencies. `package-lock.json` also carries electron-builder's Windows-only peer
packages (`electron-winstaller`, `electron-builder-squirrel-windows`) — npm 11
auto-installs peers, so they have to be in the lock or `npm ci` fails with
"Missing from lock file".

### buefy 3 / bulma 1 theming

The app is themed **through bulma 1's CSS custom properties** in the `:root` block at
the end of `src/renderer/App.vue` (bulma 1 replaced its SCSS variables with CSS
variables, and buefy's stylesheet is prebuilt). That block:

- sets the palette from `assets/scss/vars.scss` (primary/link `#3d71ff`, info `#209cee`,
  success `#23d160`, warning `#f7ba2a`, danger `#ff4949`, the neutral greys and
  `--bulma-text: #4a4a4a`), both as `hsl` triplets (bulma derives hover/light/dark shades
  from them) and as plain values;
- restores bulma 0.7's geometry so the layout doesn't move: 4px radius, `#dbdbdb`
  borders, 2.25em control height, the original control/button paddings, `html`
  font-size 16px and the system font stack on controls;
- puts back a handful of pre-upgrade details with plain rules below it: `justify-content:
  flex-start` in `.b-table` header cells, the `.tags` bottom margin, the 700 label
  weight, the white `.progress-value`, the checkbox outline colour and the dropdown
  menu z-index (buefy 3's own rule for the mobile-modal dropdown is more specific).

Two buefy 3 behaviours worth knowing:

- `<b-dropdown>`/`b-clockpicker` render `.background` (a full-screen dim) and
  `is-mobile-modal` turns the menu into a centred modal **below 1024px** — the app's
  window is 1000px wide, so the dropdowns do use that modal presentation (as they did
  with buefy 0.8) and the menu must stay above the dim (`z-index` rule in `App.vue`).
- buefy 3's toasts/snackbars are styled under a `.notices` wrapper; the port renders
  its own `.toast-container` (see `ui/ToastHost.vue`) and colours it with bulma's
  `--bulma-*` variables.

---

## Troubleshooting

| symptom | fix |
| --- | --- |
| `The SUID sandbox helper binary ... is not configured correctly` (Ubuntu 23.10+ / any distro that restricts unprivileged user namespaces) | `npm run dev` detects this and starts Electron with `--no-sandbox` automatically. To get a real sandbox back: `sudo chown root:root node_modules/electron/dist/chrome-sandbox && sudo chmod 4755 node_modules/electron/dist/chrome-sandbox` (re-apply after `npm ci`). Packaged builds need the same: `./blockerator-*.AppImage --no-sandbox` |
| `Running as root without --no-sandbox is not supported` | you are root (e.g. inside a container) — `NO_SANDBOX=1 npm run dev`, or `./blockerator-*.AppImage --no-sandbox` |
| no window appears (headless / CI) | `xvfb-run -a npm run dev` runs it without a visible window — use `npm run e2e` for automated verification |
| `error while loading shared libraries: libnss3.so` / `libgbm.so.1` / `libasound.so.2` | install the Chromium runtime libraries listed in [Requirements](#requirements) |
| `Downloading Electron binary...` on the first run | expected; Electron fetches its binary lazily. Pre-fetch with `node node_modules/electron/install.js` |
| blank window | run in dev mode and check the DevTools console; the renderer relies on `nodeIntegration` + the `src/main/preload.js` shim (see the `preload ... absolute path` row below) |
| `preload script must have absolute path` in the console (blank window) | webpack is inlining `__dirname` into a *source*-relative value, so `preload: path.join(__dirname, 'preload.js')` stays relative, the preload never runs, `require('electron').remote` is undefined and the app renders nothing. Keep `node: { __dirname: false, __filename: false }` in `.electron-vue/webpack.*.config.js` |
| the remote rule camera shows nothing / `No camera found` | the QR scanning feature needs a webcam: the main process grants media permission (`session.setPermissionRequestHandler`) and macOS builds declare `NSCameraUsageDescription`. On Linux check `ls /dev/video*` and that your user can read the node (usually the `video` group). Errors are shown in the scanning overlay itself |
| dev server fails to start | port `9080` is already in use — stop the other process |
| `npm run build` fails while making the AppImage | the AppImage step downloads its own tooling (`7za`/`appimage`); on unusual systems (e.g. musl/Alpine, missing `fuse`) it can fail — `npm run build:dir` still produces the runnable unpacked app |
| `npm run build` on Linux never finishes / tries to build a snap | snap is not enabled here (`build.linux.target` is `["AppImage"]`); if you add `"snap"` yourself, install `snapcraft` first |
| packaged app "won't close" | it is in LIVE mode — *File → Quit*, or `pkill blocker` (Linux) / Task Manager (Windows) |

---

This project was generated with [electron-vue](https://github.com/SimulatedGREG/electron-vue)@[8fae476](https://github.com/SimulatedGREG/electron-vue/tree/8fae4763e9d225d3691b627e83b9e09b56f6c935) using [vue-cli](https://github.com/vuejs/vue-cli). Documentation about the original structure can be found [here](https://simulatedgreg.gitbooks.io/electron-vue/content/index.html).
