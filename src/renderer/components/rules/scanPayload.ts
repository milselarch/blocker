/**
 * Parser for the payload behind a remote-rule QR code.
 *
 * The payload has the shape `<unix-seconds>?A=<minutes>`, e.g.
 * `1586837506?A=60&B=1`. Extra `key=value` pairs are accepted (and ignored)
 * so the encoding can grow later; the timestamp and the allowance are the
 * parts that matter.
 */

export interface ScanPayload {
  ok: boolean
  stamp?: number
  minutes?: number
  error?: string
}

const PAYLOAD = /^([0-9]+)\?(.+)$/
const ARG = /^([a-zA-Z]+)=(.+)$/

export function parseScanPayload (content: unknown): ScanPayload {
  const payload = String(content === undefined || content === null ? '' : content).trim()

  if (payload === '') {
    return { ok: false, error: 'MALFORMED QR CODE' }
  }

  const match = PAYLOAD.exec(payload)
  if (match === null) {
    return { ok: false, error: `MALFORMED QR CODE ${payload}` }
  }

  const stamp = Number(match[1])
  const query = match[2]

  let minutes: number | null = null
  for (const arg of query.split('&')) {
    const argMatch = ARG.exec(arg)
    if (argMatch === null) {
      return { ok: false, error: `MALFORMED QR ARGS ${payload}` }
    }

    if (argMatch[1] === 'A') {
      minutes = Number(argMatch[2])
    }
  }

  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) {
    return { ok: false, error: `BAD ALLOWANCE ${minutes}` }
  }

  if (!Number.isFinite(stamp)) {
    return { ok: false, error: `BAD STAMP ${stamp}` }
  }

  return { ok: true, stamp, minutes }
}

export default parseScanPayload
