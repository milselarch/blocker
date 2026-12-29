'use strict'

/**
 * `Misc.getTimePassed()` is the monotonic clock the wait/unlock logic uses.
 * Tests replace it with a controllable one instead of sleeping.
 */
const Misc = require('@/misc.js').default

function freezeClock (startSeconds) {
  let now = typeof startSeconds === 'number' ? startSeconds : 1000
  const original = Misc.getTimePassed

  Misc.getTimePassed = () => now

  return {
    now: () => now,
    advance (seconds) {
      now += seconds
      return now
    },
    restore () {
      Misc.getTimePassed = original
    }
  }
}

module.exports = { freezeClock }
