import BLOCK_STATES from '@/components/blockStates'

describe('blockStates', () => {
  it('exposes the states the block view transitions through', () => {
    expect(BLOCK_STATES.ALL).to.deep.equal([
      'unblocked', 'blocked', 'waiting', 'waited', 'allowing'
    ])
    expect(BLOCK_STATES.unblocked).to.equal('unblocked')
    expect(BLOCK_STATES.blocked).to.equal('blocked')
    expect(BLOCK_STATES.waiting).to.equal('waiting')
    expect(BLOCK_STATES.waited).to.equal('waited')
    expect(BLOCK_STATES.allowing).to.equal('allowing')
    expect(BLOCK_STATES.includes('blocked')).to.equal(true)
    expect(BLOCK_STATES.includes('nope')).to.equal(false)
  })

  it('is immutable', () => {
    expect(Object.isFrozen(BLOCK_STATES)).to.equal(true)
    expect(() => { BLOCK_STATES.blocked = 'nope' }).to.throw()
  })
})
