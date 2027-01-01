/**
 * A task rule whose allowance can be handed out from another device: the rule
 * shows a barcode/QR, the app scans a payload carrying an amount and a
 * timestamp (see store/modules/state.ts -> addRemoteAllowance).
 */
import Misc from '@/misc'
import TaskRule from './TaskRule'
import type { TaskRuleJson, TaskRuleOptions, TaskRuleChange } from './TaskRule'

export interface RemoteRuleOptions extends TaskRuleOptions {
  secret?: string | true
}

export interface RemoteRuleChange extends TaskRuleChange {
  secret?: string | null
}

export interface RemoteRuleJson extends TaskRuleJson {
  secret: string
}

class RemoteRule extends TaskRule {
  static DEFAULT_SECRET_LENGTH = 2
  static RULE_TYPE = 'REMOTE'

  secret!: string

  constructor ({
    ruleType = RemoteRule.RULE_TYPE,
    platform = null,
    blockDuration = 300,
    lockTime = 300,
    locked = false,
    timestamp = null,
    ID = null,
    saved = false,

    name = 'test-name',
    nameType = 'text',
    programName = 'test-program',
    programType = 'text',

    onlyActiveUsage = false,
    enableAllowance = true,
    dailyAllowance = 0,
    maxAllowance = 3600 * 24,

    secret = true
  }: RemoteRuleOptions = {}) {
    super({
      ruleType,
      platform,
      blockDuration,
      lockTime,
      locked,
      timestamp,
      ID,
      saved,

      name,
      nameType,
      programName,
      programType,

      onlyActiveUsage,
      enableAllowance,
      dailyAllowance,
      maxAllowance
    })

    this.setSecretCode(secret)
  }

  setSecretCode (secret: string | true): void {
    if (secret === true) {
      secret = this.makeSecret()
    }

    Misc.assert(secret !== undefined)
    this.secret = secret
  }

  makeSecret (): string {
    return Misc.makeSecret(RemoteRule.DEFAULT_SECRET_LENGTH)
  }

  override hasChanged (data: RemoteRuleChange): boolean {
    return this._hasChanged(data)
  }

  override _hasChanged ({
    name = null,
    nameType = null,
    programName = null,
    programType = null,
    blockDuration = null,

    platform = null,
    lockTime = null,
    locked = null,
    timestamp = null,
    saved = null,

    onlyActiveUsage = null,
    enableAllowance = null,
    dailyAllowance = null,
    maxAllowance = null,

    secret = null
  }: RemoteRuleChange): boolean {
    if (enableAllowance === null) { enableAllowance = this.enableAllowance }
    if (dailyAllowance === null) { dailyAllowance = this.dailyAllowance }
    if (onlyActiveUsage === null) { onlyActiveUsage = this.onlyActiveUsage }
    if (maxAllowance === null) { maxAllowance = this.maxAllowance }
    if (secret === null) { secret = this.secret }

    return super._hasChanged({
      name,
      nameType,
      programName,
      programType,
      blockDuration,

      platform,
      lockTime,
      locked,
      timestamp,
      saved,

      onlyActiveUsage,
      enableAllowance,
      dailyAllowance,
      maxAllowance
    }) || (
      secret !== this.secret
    )
  }

  override jsonify (): RemoteRuleJson {
    return this._jsonify() as unknown as RemoteRuleJson
  }

  override _jsonify (_extraRuleJson: Record<string, unknown> = {}): RemoteRuleJson {
    return super._jsonify({
      secret: this.secret
    }) as unknown as RemoteRuleJson
  }
}

export default RemoteRule
