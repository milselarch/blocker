/**
 * Blocks everything during a window of the day (or outside of it, when the
 * window wraps over midnight) for the first `startWait` seconds after the app
 * was opened.
 */
import assert from '@/assert'
import BaseRule from './BaseRule'
import type { BaseRuleOptions, BaseRuleJson, RuleChange } from './BaseRule'
import moment from 'moment'
import type { Duration } from 'moment'

export interface TimeRuleOptions extends BaseRuleOptions {
  startTime?: Duration | Date | number | string
  endTime?: Duration | Date | number | string
  startWait?: number
}

export interface TimeRuleChange extends RuleChange {
  startTime?: Duration | Date | number | null
  endTime?: Duration | Date | number | null
  startWait?: number | null
}

export interface TimeRuleJson extends BaseRuleJson {
  startTime: number
  endTime: number
  startWait: number
}

const DAY_SECONDS = 24 * 3600

class TimeRule extends BaseRule {
  static RULE_TYPE = 'TIME-OF-DAY'

  startTime!: Duration
  endTime!: Duration
  startWait!: number

  constructor ({
    ruleType = TimeRule.RULE_TYPE,
    platform = null,
    blockDuration = 300,
    lockTime = 300,
    locked = false,
    timestamp = null,
    ID = null,
    saved = false,

    startTime = moment.duration({ hours: 22 }),
    endTime = moment.duration({ hours: 6 }),
    startWait = 0
  }: TimeRuleOptions = {}) {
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

    this.setStartTime(startTime)
    this.setEndTime(endTime)
    this.setStartWait(startWait)
  }

  getMomentStart (): moment.Moment {
    return moment('00:00:00', 'HH:mm:ss').add(this.startTime.asSeconds(), 'seconds')
  }

  getMomentEnd (): moment.Moment {
    return moment('00:00:00', 'HH:mm:ss').add(this.endTime.asSeconds(), 'seconds')
  }

  getStartSecs (): number {
    return this.startTime.asSeconds()
  }

  getEndSecs (): number {
    return this.endTime.asSeconds()
  }

  getStartTime (isDate = false): Duration | Date {
    if (isDate === true) {
      return this.getMomentStart().toDate()
    }

    return this.startTime
  }

  getEndTime (isDate = false): Duration | Date {
    if (isDate === true) {
      return this.getMomentEnd().toDate()
    }

    return this.endTime
  }

  secsFromDayStart (dateObj: Date): number {
    const dayStartDate = new Date(dateObj.getTime())
    // Date.setHours(hour, min, sec, millisec)
    dayStartDate.setHours(0, 0, 0, 0)
    return (dateObj.getTime() - dayStartDate.getTime()) / 1000
  }

  setStartTime (startTime: Duration | Date | number | string): void {
    this.startTime = this._parseTime(startTime)
    assert(this.startTime.asSeconds() < DAY_SECONDS)
  }

  setEndTime (endTime: Duration | Date | number | string): void {
    this.endTime = this._parseTime(endTime)
    assert(this.endTime.asSeconds() < DAY_SECONDS)
  }

  private _parseTime (time: Duration | Date | number | string): Duration {
    if (typeof time === 'string') {
      time = parseInt(time, 10)
    }

    if (time instanceof Date) {
      return moment.duration(this.secsFromDayStart(time), 'seconds')
    }

    if (typeof time === 'number') {
      return moment.duration(time, 'seconds')
    }

    return time
  }

  setStartWait (startWait: number): void {
    assert(typeof startWait === 'number')
    assert(startWait < DAY_SECONDS)
    this.startWait = startWait
  }

  override hasChanged (data: TimeRuleChange): boolean {
    return this._hasChanged(data)
  }

  override _hasChanged ({
    startTime = null,
    endTime = null,
    startWait = null,

    platform = null,
    blockDuration = null,
    lockTime = null,
    locked = null,
    timestamp = null,
    saved = null
  }: TimeRuleChange): boolean {
    if (startTime === null) { startTime = this.startTime }
    if (endTime === null) { endTime = this.endTime }
    if (startWait === null) { startWait = this.startWait }

    // accepts both the runtime shape (Date or moment duration) and the
    // persisted one (seconds of the day as a number, see jsonify)
    const toSeconds = (time: Duration | Date | number): number => {
      if (time instanceof Date) { return this.secsFromDayStart(time) }
      if (typeof time === 'number') { return time }
      return time.asSeconds()
    }

    const startSeconds = toSeconds(startTime)
    const endSeconds = toSeconds(endTime)

    return super._hasChanged({
      platform,
      blockDuration,
      lockTime,
      locked,
      timestamp,
      saved
    }) || (
      startSeconds !== this.startTime.asSeconds() ||
      endSeconds !== this.endTime.asSeconds() ||
      startWait !== this.startWait
    )
  }

  override jsonify (): TimeRuleJson {
    return this._jsonify({}) as unknown as TimeRuleJson
  }

  override _jsonify (_extraRuleJson: Record<string, unknown> = {}): TimeRuleJson {
    return super._jsonify({
      startTime: this.startTime.asSeconds(),
      endTime: this.endTime.asSeconds(),
      startWait: this.startWait
    }) as unknown as TimeRuleJson
  }

  test (data: { dateTime?: Date, timeSinceStart?: number } = {}): [boolean, unknown[]] {
    return this._test(data)
  }

  _test ({
    dateTime = new Date(),
    timeSinceStart = 0
  }: { dateTime?: Date, timeSinceStart?: number }): [boolean, unknown[]] {
    const secondsNow = this.secsFromDayStart(dateTime)
    const endSeconds = this.endTime.asSeconds()
    const startSeconds = this.startTime.asSeconds()
    let blocked = false

    if (timeSinceStart < this.startWait) {
      blocked = true
    } else if (startSeconds > endSeconds) {
      blocked = (
        (secondsNow > startSeconds) ||
        (secondsNow < endSeconds)
      )
    } else {
      blocked = (
        (secondsNow > startSeconds) &&
        (secondsNow < endSeconds)
      )
    }

    return [blocked, []]
  }
}

export default TimeRule
