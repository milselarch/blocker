# buefy stylesheet (vendored)

These files are copied verbatim from **buefy 0.8.20**
(<https://github.com/buefy/buefy>, MIT — see `LICENSE`), specifically
`node_modules/buefy/src/scss/` minus `buefy-build.scss`.

The app no longer uses buefy's Vue 2 components — the widgets in
`src/renderer/components/ui/` are Vue 3 rewrites that keep buefy's class names —
but the stylesheet is still what makes those widgets look like the pre-port app.

The package itself was removed from `package.json`: `buefy@0.8` declares
`peerDependencies: { "vue": "^2.5.18" }`, which makes `npm ci` fail with
`ERESOLVE` in a Vue 3 project.

To update, re-copy `node_modules/buefy/src/scss/` from the version you want
(bulma is still a normal dependency; nothing here imports it).
