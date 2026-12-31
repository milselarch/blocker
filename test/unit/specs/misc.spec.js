import Misc from '@/misc.js'

describe('misc.js', () => {
  it('counts words', () => {
    expect(Misc.countWords('  hello   world ')).to.equal(2)
    expect(Misc.countWords('one\ntwo\tthree')).to.equal(3)
  })

  it('counts unique words', () => {
    expect(Misc.countUniqueWords('a b a c c c')).to.equal(3)
    expect(Misc.countUniqueWords('')).to.equal(0)
  })

  it('hashes deterministically with sha256', () => {
    const hash = Misc.makeHash('pomodoro')
    expect(hash).to.equal(Misc.makeHash('pomodoro'))
    expect(hash).to.have.length(64)
    expect(hash).to.not.equal(Misc.makeHash('pomodoro '))
  })

  it('generates secrets of the requested length', () => {
    expect(Misc.makeSecret()).to.have.length(10)
    expect(Misc.makeSecret(8)).to.have.length(16)
  })

  it('calculates the seconds left of a countdown', () => {
    const start = 1600000000000
    expect(Misc.getSecondsLeft(start, 60, start)).to.equal(60)
    expect(Misc.getSecondsLeft(start, 60, start + 15000)).to.equal(45)
    // never goes negative
    expect(Misc.getSecondsLeft(start, 60, start + 120000)).to.equal(0)
  })

  it('calculates the start of a day', () => {
    const date = new Date(2021, 4, 11, 23, 37, 34)
    const dayStart = new Date(2021, 4, 11, 0, 0, 0)
    expect(Misc.getDayStartSecs(date)).to.equal(dayStart.getTime() / 1000)
  })

  it('finds duplicates in arrays', () => {
    expect(Misc.getDuplicates(['a', 'b', 'a', 'c', 'c'])).to.deep.equal(['a', 'c'])
    expect(Misc.hasDuplicates(['a', 'b'])).to.equal(false)
    expect(Misc.hasDuplicates(['a', 'a'])).to.equal(true)
  })

  it('converts wildcard patterns to regular expressions', () => {
    expect(Misc.wildcardToRegExp('*chrome*').test('google-chrome')).to.equal(true)
    expect(Misc.wildcardToRegExp('fire*').test('firefox')).to.equal(true)
    expect(Misc.wildcardToRegExp('fire*').test('waterfox')).to.equal(false)
    expect(Misc.wildcardToRegExp('a.b').test('a.b')).to.equal(true)
    expect(Misc.wildcardToRegExp('a.b').test('axb')).to.equal(false)
  })

  it('reads the name of a single key object', () => {
    expect(Misc.getVarStringName({ duration: 25 })).to.equal('duration')
  })

  it('counts the days since the epoch', () => {
    const date = new Date(2021, 4, 11, 23, 37, 34)

    expect(Misc.getDaysFromEpoch(date)).to.equal(Math.floor(date / 86400000))
  })

  it('never runs the monotonic clock backwards', () => {
    const first = Misc.getTimePassed()
    const second = Misc.getTimePassed()

    expect(first).to.be.a('number')
    expect(second).to.be.at.least(first)
  })

  it('stops every track of a media stream', () => {
    const stopped = []
    const stream = {
      getTracks: () => [
        { stop: () => stopped.push('first'), track: 1 },
        { stop: () => stopped.push('second'), track: 2 }
      ],
      removeTrack (track) { stopped.push(`removed:${track.track}`) }
    }

    Misc.stopMediaStream(stream)

    expect(stopped).to.deep.equal(['first', 'removed:1', 'second', 'removed:2'])
  })

  it('tolerates a missing media stream', () => {
    expect(() => Misc.stopMediaStream(null)).to.not.throw()
    expect(() => Misc.stopMediaStream(undefined)).to.not.throw()
  })
})
