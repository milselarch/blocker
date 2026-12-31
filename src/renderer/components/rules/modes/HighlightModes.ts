// https://gist.github.com/douglasduteil/5089187
import CodeMirror from 'codemirror'

/* eslint-disable @typescript-eslint/no-explicit-any */

type ModeStream = {
  next: () => string | null
  match: (pattern: RegExp, consume?: boolean) => boolean | RegExpMatchArray | null
}

type ModeState = Record<string, unknown>

// these modes come from a gist and predate the codemirror typings
const defineMode = CodeMirror.defineMode as unknown as (
  name: string,
  factory: () => any
) => void

defineMode('text', (() => {
  // let g = 0

  const tokenBase = (stream: ModeStream): string => {
    stream.next()
    return 'text'
  }

  return {
    startState: (_base: ModeState) => { /* g = 0 */ },
    token: tokenBase
  }
}))

defineMode('none', (() => {
  // let g = 0

  const tokenBase = (stream: ModeStream): string => {
    stream.next()
    return 'text'
  }

  return {
    startState: (_base: ModeState) => { /* g = 0 */ },
    token: tokenBase
  }
}))

defineMode('wildcard', (() => {
  // const otherChar = /^[\^\$\.\+\?\*]/
  // let g = 0

  const tokenBase = (stream: ModeStream): string => {
    let ch = stream.next()
    if (ch === '*') {
      return 'a'
    } else if (ch === '\\' && stream.match(/\\*\*/)) {
      return 'b'
    } else {
      return 'text'
    }
  }

  return {
    startState: (_base: ModeState) => { /* g = 0 */ },
    token: tokenBase
  }
}))

CodeMirror.defineMIME('text/text', 'text')

defineMode('regex', (() => {
  const otherChar = /^[\^$.+?*]/
  let g = 0

  const tokenBase = (stream: ModeStream): string => {
    let ch = stream.next()

    if (ch === '\\' && stream.match(/./, false)) {
      if (stream.match(/u\w{4}/)) {
        return 'a'
      } else if (stream.match(/u/)) {
        return 'err'
      } else if (stream.match(/x\w{2}/)) {
        return 'a'
      } else if (stream.match(/x/)) {
        return 'err'
      } else if (stream.match(/./)) {
        return 'a'
      }

      return 'a'
    }

    if (ch === '{') {
      if (stream.match(/(\d|\d,\d?)\}/)) {
        return 'a'
      }
    }

    if (ch === '[' && stream.match(/[^\]]+\]/)) {
      return 'b'
    } else if (ch === '|') {
      return 'g' + g
    } else if (ch === '(') {
      stream.match(/[?!:]+/)
      return 'g' + (++g % 5)
    }

    if (ch === ')') {
      if (g - 1 < 0) { return 'err' }
      return 'g' + (g-- % 5)
    }

    if (ch !== null && otherChar.test(ch)) {
      return 'a'
    }

    return 'text'
  }

  return {
    startState: (_base: ModeState) => { g = 0 },
    token: tokenBase
  }
}))

CodeMirror.defineMIME('text/x-regex', 'regex')
