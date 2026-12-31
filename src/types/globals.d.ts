/**
 * Globals the electron-vue build injects, plus the handful of untyped modules
 * the app still pulls in.
 */

/** absolute path of `<resources>/static`, injected by the webpack DefinePlugin */
declare var __static: string
/** command line arguments of the app, captured at boot */
declare var ARGV: string[]

interface Window {
  /** set by vue's dev helpers on the app root, used by the e2e harness */
  __vue__?: any
}

declare module '*.png' {
  const source: string
  export default source
}
declare module '*.svg' {
  const source: string
  export default source
}
declare module '*.mp3' {
  const source: string
  export default source
}
declare module '*.wav' {
  const source: string
  export default source
}
declare module '*.ttf' {
  const source: string
  export default source
}

declare module 'pify'
declare module 'neat-csv'
declare module 'sec'
declare module 'ps-node'
declare module 'parent-process-pid'
