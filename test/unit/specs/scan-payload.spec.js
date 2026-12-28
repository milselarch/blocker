import { parseScanPayload } from '@/components/rules/scanPayload'

describe('scanPayload.js', () => {
  it('parses a timestamp and an allowance', () => {
    const payload = parseScanPayload('1586837506?A=60')
    expect(payload.ok).to.equal(true)
    expect(payload.stamp).to.equal(1586837506)
    expect(payload.minutes).to.equal(60)
  })

  it('accepts extra arguments', () => {
    const payload = parseScanPayload('1586837506?A=5&B=1')
    expect(payload.ok).to.equal(true)
    expect(payload.minutes).to.equal(5)
  })

  it('tolerates surrounding whitespace', () => {
    const payload = parseScanPayload('  1586837506?A=60\n')
    expect(payload.ok).to.equal(true)
    expect(payload.stamp).to.equal(1586837506)
  })

  it('parses the same payload repeatedly', () => {
    // a global regex used to reset lastIndex and fail every other time
    for (let k = 0; k < 5; k++) {
      expect(parseScanPayload('1586837506?A=60').ok).to.equal(true)
    }
  })

  it('rejects payloads without a timestamp or query', () => {
    for (const bad of ['', 'nonsense', '1586837506', '?A=60', '1586837506?']) {
      expect(parseScanPayload(bad).ok, bad).to.equal(false)
    }
  })

  it('rejects malformed argument lists', () => {
    for (const bad of ['1586837506?A', '1586837506?A=60&', '1586837506?=60', '1586837506?A=60=B']) {
      expect(parseScanPayload(bad).ok, bad).to.equal(false)
    }
  })

  it('rejects allowances that are not positive numbers', () => {
    for (const bad of ['1586837506?A=0', '1586837506?A=-5', '1586837506?A=abc', '1586837506?B=5']) {
      expect(parseScanPayload(bad).ok, bad).to.equal(false)
    }
  })
})
