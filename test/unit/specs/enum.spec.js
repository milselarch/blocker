import Enum from '@/Enum.js'

describe('Enum.js', () => {
  const STATES = Enum('unblocked', 'blocked', 'waiting')

  it('maps each key to its own name', () => {
    expect(STATES.unblocked).to.equal('unblocked')
    expect(STATES.blocked).to.equal('blocked')
  })

  it('exposes the allowed values', () => {
    expect(STATES.ALL).to.deep.equal(['unblocked', 'blocked', 'waiting'])
    expect(STATES.length).to.equal(3)
    expect(STATES.includes('waiting')).to.equal(true)
    expect(STATES.includes('nope')).to.equal(false)
  })

  it('is immutable', () => {
    expect(() => { STATES.blocked = 'nope' }).to.throw()
    expect(() => { STATES.newKey = 'nope' }).to.throw()
    expect(Object.isFrozen(STATES)).to.equal(true)
    expect(() => STATES.unknownKey).to.throw()
  })

  it('rejects duplicate and reserved names', () => {
    expect(() => Enum('a', 'a')).to.throw()
    expect(() => Enum('ALL')).to.throw()
    expect(() => Enum('length')).to.throw()
  })
})
