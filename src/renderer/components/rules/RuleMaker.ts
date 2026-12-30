/**
 * Rebuilds a rule instance from the plain json that is stored in the vuex
 * state. Every rule class knows its own `RULE_TYPE`.
 */
import assert from '@/assert'
import PomodoroRule from './PomodoroRule'
import TaskRule from './TaskRule'
import RemoteRule from './RemoteRule'
import TimeRule from './TimeRule'
import type BaseRule from './BaseRule'

export type AnyRule = BaseRule

function makeRule (ruleJson: { ruleType?: string, [key: string]: unknown }): AnyRule {
  assert(ruleJson !== null && typeof ruleJson === 'object')

  if (ruleJson.ruleType === TaskRule.RULE_TYPE) {
    return new TaskRule(ruleJson as any)
  } else if (ruleJson.ruleType === TimeRule.RULE_TYPE) {
    return new TimeRule(ruleJson as any)
  } else if (ruleJson.ruleType === PomodoroRule.RULE_TYPE) {
    return new PomodoroRule(ruleJson as any)
  } else if (ruleJson.ruleType === RemoteRule.RULE_TYPE) {
    return new RemoteRule(ruleJson as any)
  }

  throw new Error(`INVALID RULEMAKER TYPE ${String(ruleJson.ruleType)}`)
}

export default makeRule
