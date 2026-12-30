/**
 * A small string enum helper: `Enum('a', 'b')` returns a frozen object whose
 * keys map to their own names, plus `ALL`, `ALLMAP`, `includes()` and `length`.
 * Reading an unknown key throws, which has caught a fair number of typos.
 */
import assert from './assert'
import misc from './misc'

type AnyFn = (...args: any[]) => any

export interface EnumObject<Name extends string = string> {
  readonly [key: string]: any
  readonly ALL: readonly Name[]
  readonly ALLMAP: Readonly<Record<Name, Name>>
  readonly length: number
  includes (value: unknown): value is Name
  toString (): string
}

function isMethod (variable: any, attr: string): boolean {
  if (variable[attr] !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(variable, attr)) {
      // not a dynamic attribute, i.e. a method on the prototype
      return true
    }
  }

  return false
}

function Enum<Name extends string> (...values: Name[]): EnumObject<Name> {
  const args = Array.from(arguments) as Name[]
  assert(!(args.includes('ALL' as Name)))
  assert(!misc.hasDuplicates(args))

  const mapping: Record<string, Name> = {}
  args.forEach(item => {
    assert(typeof item === 'string')
    assert(![
      'length', 'includes', 'ALL'
    ].includes(item))

    mapping[item] = item
  })

  const allowedValues = args.slice(0)
  const frozenMapping = Object.freeze(mapping)

  const newEnum = new Proxy(frozenMapping, {
    get (target, name) {
      if (name === 'ALL') {
        return allowedValues.slice(0)
      } else if (name === 'ALLMAP') {
        return frozenMapping
      } else if (name === 'length') {
        return allowedValues.length
      } else if (name === 'includes') {
        return (value: unknown) => allowedValues.includes(value as Name)
      } else if (typeof name === 'string' && isMethod(allowedValues, name)) {
        return (allowedValues.slice(0) as any)[name]
      } else if (name === Symbol.toStringTag) {
        return 'Enum'
      } else if (typeof name === 'string' && name.startsWith('__v_')) {
        // vue 3 probes reactive objects for these (isRef, isReactive, markRaw...)
        // and the enum must not explode when it is used as a binding
        return undefined
      } else if (name === 'toJSON' || name === 'valueOf' || name === 'then') {
        return undefined
      } else if (typeof name === 'string' && !(name in frozenMapping)) {
        throw new Error(`ENUM PROP DOES NOT EXIST ${String(name)}`)
      }

      return frozenMapping[name as string]
    },

    set (_target, name, value) {
      throw new Error(`ENUM IS READONLY - ${String(name)} = ${String(value)}`)
    }
  }) as unknown as EnumObject<Name>

  return Object.freeze(newEnum)
}

export default Enum
