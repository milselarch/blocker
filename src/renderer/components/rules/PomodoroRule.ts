/**
 * The pomodoro cycle: work for `duration` minutes, then either a short break or
 * (every fourth pomodoro) a long one. While the break runs everything is
 * blocked; afterwards the app asks for a new pomodoro (see BlockView).
 */
import BaseRule from './BaseRule'
import type { BaseRuleOptions, BaseRuleJson, RuleChange } from './BaseRule'
import Misc from '@/misc'

export type PomodoroState = 'unblock' | 'ongoing' | 'break' | 'prompt'

export interface PomodoroRuleOptions extends BaseRuleOptions {
  optIn?: boolean
  duration?: number
  shortBreak?: number
  longBreak?: number
}

export interface PomodoroRuleChange extends RuleChange {
  duration?: number | null
  shortBreak?: number | null
  longBreak?: number | null
  optIn?: boolean | null
}

export interface PomodoroRuleJson extends BaseRuleJson {
  duration: number
  shortBreak: number
  longBreak: number
  optIn: boolean
}

const MINUTE = 60 * 1000

class PomodoroRule extends BaseRule {
  static RULE_TYPE = 'POMODORO'
  static STATES: { readonly [key: string]: PomodoroState } = {
    unblock: 'unblock',
    ongoing: 'ongoing',
    break: 'break',
    prompt: 'prompt'
  }

  optIn!: boolean
  duration!: number
  shortBreak!: number
  longBreak!: number

  constructor ({
    ruleType = PomodoroRule.RULE_TYPE,
    platform = null,
    blockDuration = 300,
    lockTime = 300,
    locked = false,
    timestamp = null,
    ID = null,
    saved = false,

    optIn = false,
    duration = 25,
    shortBreak = 5,
    longBreak = 15
  }: PomodoroRuleOptions = {}) {
    super({
      ruleType,
      platform,
      blockDuration,
      lockTime,
      locked,
      timestamp,
      ID,
      saved
    })

    this.setDuration(duration)
    this.setShortBreak(shortBreak)
    this.setLongBreak(longBreak)
    this.setOptIn(optIn)
  }

  setOptIn (optIn: boolean): void { this.optIn = optIn }
  setLongBreak (longBreak: number): void { this.longBreak = longBreak }
  setShortBreak (shortBreak: number): void { this.shortBreak = shortBreak }
  setDuration (duration: number): void { this.duration = duration }

  override hasChanged (data: PomodoroRuleChange): boolean {
    return this._hasChanged(data)
  }

  override _hasChanged ({
    duration = null,
    shortBreak = null,
    longBreak = null,
    optIn = null,

    platform = null,
    blockDuration = null,
    lockTime = null,
    locked = null,
    timestamp = null,
    saved = null
  }: PomodoroRuleChange): boolean {
    if (duration === null) { duration = this.duration }
    if (shortBreak === null) { shortBreak = this.shortBreak }
    if (longBreak === null) { longBreak = this.longBreak }
    if (optIn === null) { optIn = this.optIn }

    return super._hasChanged({
      platform,
      blockDuration,
      lockTime,
      locked,
      timestamp,
      saved
    }) || (
      duration !== this.duration ||
      shortBreak !== this.shortBreak ||
      longBreak !== this.longBreak ||
      optIn !== this.optIn
    )
  }

  override jsonify (): PomodoroRuleJson {
    return this._jsonify({}) as unknown as PomodoroRuleJson
  }

  override _jsonify (_extraRuleJson: Record<string, unknown> = {}): PomodoroRuleJson {
    return super._jsonify({
      duration: this.duration,
      shortBreak: this.shortBreak,
      longBreak: this.longBreak,
      optIn: this.optIn
    }) as unknown as PomodoroRuleJson
  }

  test ({ start = null, pomodoroNo = 1, timeNow = null }: {
    start?: number | Date | null
    pomodoroNo?: number
    timeNow?: number | Date | null
  } = {}): PomodoroState {
    return this._test({ start, pomodoroNo, timeNow })
  }

  _test ({
    start = null,
    pomodoroNo = 1,
    timeNow = null
  }: { start?: number | Date | null, pomodoroNo?: number, timeNow?: number | Date | null }): PomodoroState {
    let startMillis: number
    if (start === null) {
      startMillis = Date.now()
    } else if (start instanceof Date) {
      startMillis = start.getTime()
    } else {
      startMillis = start
    }

    let nowMillis: number
    if (timeNow === null) {
      nowMillis = Date.now()
    } else if (timeNow instanceof Date) {
      nowMillis = timeNow.getTime()
    } else {
      nowMillis = timeNow
    }

    const breakMillis = (pomodoroNo === 3 ? this.longBreak : this.shortBreak) * MINUTE
    const endPomodoro = startMillis + this.duration * MINUTE
    const endBreak = endPomodoro + breakMillis

    let state: PomodoroState = 'unblock'

    if (nowMillis > endBreak) {
      state = 'prompt'
    } if ((endBreak > nowMillis) && (nowMillis > endPomodoro)) {
      state = 'break'
    } else if ((endPomodoro > nowMillis) && (nowMillis > startMillis)) {
      state = 'ongoing'
    }

    return state
  }

  secondsLeft (start: number, duration?: number): number {
    if (duration === undefined) { duration = this.duration }
    return Misc.getSecondsLeft(start, this.duration * 60)
  }
}

export default PomodoroRule
