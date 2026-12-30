/**
 * Common shape of every rule. A rule is a plain object that can be serialised
 * to json (what vuex persists), rebuilt from that json (see RuleMaker) and
 * asked whether it blocks something right now.
 */
import assert from '@/assert'

export interface BaseRuleOptions {
  ruleType?: string | null
  platform?: string | null
  blockDuration?: number
  lockTime?: number
  locked?: boolean
  timestamp?: number | null
  ID?: string | null
  saved?: boolean
}

export interface BaseRuleJson {
  [key: string]: unknown
  ruleType: string
  platform: string
  blockDuration: number
  lockTime: number
  timestamp: number
  locked: boolean
  ID: string
  saved: boolean
}

export interface RuleChange {
  platform?: string | null
  blockDuration?: number | null
  lockTime?: number | null
  locked?: boolean | null
  timestamp?: number | null
  saved?: boolean | null
}

class BaseRule {
  static RULE_TYPE = 'BASERULE'

  ruleType!: string
  platform!: string
  blockDuration!: number
  lockTime!: number
  locked!: boolean
  timestamp!: number
  ID!: string
  saved!: boolean

  constructor ({
    ruleType = null,
    platform = null,
    blockDuration = 300,
    lockTime = 600,
    locked = false,
    timestamp = null,
    ID = null,
    saved = false
  }: BaseRuleOptions = {}) {
    const self = this

    assert(ruleType !== null)
    assert(ruleType === (self.constructor as typeof BaseRule).RULE_TYPE)

    self.saved = saved
    self.ruleType = ruleType as string
    self.setBlockDuration(blockDuration)
    self.setTimestamp(timestamp)
    self.setLockStatus(locked)
    self.setPlatform(platform)
    self.setLockTime(lockTime)
    self.setID(ID)
  }

  setBlockDuration (blockDuration: number): void {
    this.blockDuration = blockDuration
  }

  setLockTime (lockTime: number): void {
    this.lockTime = lockTime
  }

  setPlatform (platform: string | null): void {
    this.platform = platform === null ? require('os').platform() : platform
  }

  setLockStatus (lockStatus: boolean): void {
    this.locked = lockStatus
  }

  lock (): void {
    this.locked = true
  }

  unlock (): void {
    this.locked = false
  }

  setTimestamp (timestamp: number | null): void {
    if (timestamp === null) {
      timestamp = Date.now()
    }
    this.timestamp = timestamp
  }

  setID (ID: string | null): void {
    assert(typeof this.timestamp === 'number')
    const rand = require('crypto').randomBytes(20).toString('hex')
    if (ID === null) {
      const stamp = String(parseInt(String(this.timestamp * 1000)))
      ID = stamp + '-' + rand
    }

    this.ID = ID
  }

  getID (): string {
    return this.ID
  }

  save (): void {
    this.saved = true
  }

  hasChanged (data: RuleChange): boolean {
    return this._hasChanged(data)
  }

  _hasChanged ({
    platform = null,
    blockDuration = null,
    lockTime = null,
    locked = null,
    timestamp = null,
    saved = null
  }: RuleChange): boolean {
    if (platform === null) { platform = this.platform }
    if (blockDuration === null) { blockDuration = this.blockDuration }
    if (lockTime === null) { lockTime = this.lockTime }
    if (locked === null) { locked = this.locked }
    if (timestamp === null) { timestamp = this.timestamp }
    if (saved === null) { saved = this.saved }

    return (
      platform !== this.platform ||
      blockDuration !== this.blockDuration ||
      lockTime !== this.lockTime ||
      locked !== this.locked ||
      timestamp !== this.timestamp ||
      saved !== this.saved
    )
  }

  jsonify (extraRuleJson: Record<string, unknown> = {}): BaseRuleJson {
    return this._jsonify(extraRuleJson)
  }

  _jsonify (extraRuleJson: Record<string, unknown> = {}): BaseRuleJson {
    const self = this
    const ruleJson: BaseRuleJson = {
      ruleType: (self.constructor as typeof BaseRule).RULE_TYPE,
      platform: self.platform,
      blockDuration: self.blockDuration,
      lockTime: self.lockTime,
      timestamp: self.timestamp,
      locked: self.locked,
      ID: self.ID,
      saved: self.saved
    }

    for (const prop in extraRuleJson) {
      // ensure extraRuleJson and ruleJson don't have overlapping properties
      if (!Object.prototype.hasOwnProperty.call(extraRuleJson, prop)) { continue }
      assert(!Object.prototype.hasOwnProperty.call(ruleJson, prop))
      ruleJson[prop] = extraRuleJson[prop]
    }

    return ruleJson
  }

  test (_data: unknown): unknown {
    throw new Error('RULE TEST UNIMPLEMENTED')
  }
}

export default BaseRule
