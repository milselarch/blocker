/**
 * Blocks a running program: matches the window title (`name`) and/or the
 * executable/command line (`program`), either exactly, as a wildcard or as a
 * regular expression. Optionally gives the user a daily allowance.
 */
import Misc from '@/misc'
import Enum from '@/Enum'
import assert from '@/assert'
import BaseRule from './BaseRule'
import type { BaseRuleOptions, BaseRuleJson, RuleChange } from './BaseRule'
import type { Task } from '../tasky'

const ALLOWED_TYPES = Enum('text', 'wildcard', 'regex')

export type PatternType = 'text' | 'wildcard' | 'regex'

export interface TaskRuleOptions extends BaseRuleOptions {
  name?: string
  nameType?: PatternType
  programName?: string
  programType?: PatternType
  onlyActiveUsage?: boolean
  enableAllowance?: boolean
  dailyAllowance?: number
  maxAllowance?: number
}

export interface TaskRuleChange extends RuleChange {
  name?: string | null
  nameType?: PatternType | null
  programName?: string | null
  programType?: PatternType | null
  onlyActiveUsage?: boolean | null
  enableAllowance?: boolean | null
  dailyAllowance?: number | null
  maxAllowance?: number | null
}

export interface TaskRuleJson extends BaseRuleJson {
  name: string
  nameType: PatternType
  programName: string
  programType: PatternType
  onlyActiveUsage: boolean
  enableAllowance: boolean
  dailyAllowance: number
  maxAllowance: number
}

class TaskRule extends BaseRule {
  static nameTypes = ALLOWED_TYPES
  static programTypes = ALLOWED_TYPES
  static RULE_TYPE = 'TASK'

  name!: string
  nameType!: PatternType
  programName!: string
  programType!: PatternType
  onlyActiveUsage!: boolean
  enableAllowance!: boolean
  dailyAllowance!: number
  maxAllowance!: number

  constructor ({
    ruleType = TaskRule.RULE_TYPE,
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
    enableAllowance = false,
    dailyAllowance = 1800,
    maxAllowance = 3600
  }: TaskRuleOptions = {}) {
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

    this.setName(name, nameType)
    this.setOnlyActiveUsage(onlyActiveUsage)
    this.setEnableAllowance(enableAllowance)
    this.setDailyAllowance(dailyAllowance)
    this.setMaxAllowance(maxAllowance)
    this.setProgram(programName, programType)
  }

  setName (name: string, nameType: PatternType): void {
    assert(TaskRule.nameTypes.includes(nameType))
    this.name = name
    this.nameType = nameType
  }

  setProgram (programName: string, programType: PatternType): void {
    assert(TaskRule.programTypes.includes(programType))
    this.programName = programName
    this.programType = programType
  }

  setOnlyActiveUsage (onlyActiveUsage: boolean): void {
    assert(typeof onlyActiveUsage === 'boolean')
    this.onlyActiveUsage = onlyActiveUsage
  }

  setDailyAllowance (dailyAllowance: number): void {
    assert(typeof dailyAllowance === 'number')
    assert(dailyAllowance >= 0)
    this.dailyAllowance = dailyAllowance
  }

  setMaxAllowance (maxAllowance: number): void {
    assert(typeof maxAllowance === 'number')
    assert(maxAllowance >= 0)
    this.maxAllowance = maxAllowance
  }

  setEnableAllowance (enable: boolean): void {
    this.enableAllowance = enable
  }

  testValue (value: string, pattern: string, patternType: PatternType): boolean {
    if (patternType === 'text') {
      value = value.replace(/\?.*$/, '')
      return value === pattern
    } else if (patternType === 'wildcard') {
      return value.match(Misc.wildcardToRegExp(pattern)) !== null
    } else if (patternType === 'regex') {
      return value.match(new RegExp(pattern)) !== null
    }

    throw new Error(`BAD PATTERN TYPE ${String(patternType)}`)
  }

  override hasChanged (data: TaskRuleChange): boolean {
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
    maxAllowance = null
  }: TaskRuleChange): boolean {
    if (name === null) { name = this.name }
    if (nameType === null) { nameType = this.nameType }
    if (programName === null) { programName = this.programName }
    if (programType === null) { programType = this.programType }
    if (enableAllowance === null) { enableAllowance = this.enableAllowance }
    if (dailyAllowance === null) { dailyAllowance = this.dailyAllowance }
    if (onlyActiveUsage === null) { onlyActiveUsage = this.onlyActiveUsage }
    if (maxAllowance === null) { maxAllowance = this.maxAllowance }

    return super._hasChanged({
      platform,
      blockDuration,
      lockTime,
      locked,
      timestamp,
      saved
    }) || (
      name !== this.name ||
      nameType !== this.nameType ||
      programName !== this.programName ||
      programType !== this.programType ||
      onlyActiveUsage !== this.onlyActiveUsage ||
      enableAllowance !== this.enableAllowance ||
      dailyAllowance !== this.dailyAllowance ||
      maxAllowance !== this.maxAllowance
    )
  }

  override jsonify (): TaskRuleJson {
    return this._jsonify({}) as unknown as TaskRuleJson
  }

  override _jsonify (extraRuleJson: Record<string, unknown> = {}): TaskRuleJson {
    const ruleJson: Record<string, unknown> = {
      name: this.name,
      nameType: this.nameType,
      programName: this.programName,
      programType: this.programType,
      onlyActiveUsage: this.onlyActiveUsage,
      enableAllowance: this.enableAllowance,
      dailyAllowance: this.dailyAllowance,
      maxAllowance: this.maxAllowance
    }

    for (const prop in extraRuleJson) {
      if (!Object.prototype.hasOwnProperty.call(extraRuleJson, prop)) { continue }
      assert(!Object.prototype.hasOwnProperty.call(ruleJson, prop))
      ruleJson[prop] = extraRuleJson[prop]
    }

    return super._jsonify(ruleJson) as unknown as TaskRuleJson
  }

  test (data: { tasks?: Task[] } & Record<string, unknown> = {}): [boolean, Task[]] {
    return this._test(data)
  }

  _test ({ tasks = [] }: { tasks?: Task[] } & Record<string, unknown>): [boolean, Task[]] {
    const blockedTasks = tasks.filter(task => this.testTask(task))
    return [blockedTasks.length > 0, blockedTasks]
  }

  testTask (task: Task): boolean {
    if (task.platform !== this.platform) {
      return false
    }

    const nameMatch = this.testValue(task.name, this.name, this.nameType)
    const programMatch = this.testValue(task.program, this.programName, this.programType)

    return nameMatch && programMatch
  }
}

export default TaskRule
