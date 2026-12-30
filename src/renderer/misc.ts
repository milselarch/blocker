/**
 * Grab bag of helpers used all over the renderer. The interesting bits are
 * `getTimePassed()` (a monotonic clock, so waiting out a timer can not be
 * cheated by changing the system clock) and `wildcardToRegExp()`.
 */
import assertFunc from './assert'

interface MediaStreamLike {
  getTracks: () => Array<{ stop: () => void }>
  removeTrack: (track: any) => void
}

function getCounterTime (): number {
  return performance.now() / 1000
}

let START_TIME: number | null = null

function regExpEscape (s: string): string {
  return s.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')
}

class Misc {
  assert (condition: unknown): void {
    return assertFunc(condition)
  }

  countWords (string: string): number {
    const words = string.trim().split(/\s+/)
    return words.length
  }

  countUniqueWords (string: string): number {
    const words = string.trim().split(/\s+/)
    const uniqueWords = [...new Set(words)]
    const index = uniqueWords.indexOf('')
    if (index !== -1) {
      uniqueWords.splice(index, 1)
    }

    return uniqueWords.length
  }

  makeHash (string: string): string {
    const hasher = require('crypto').createHash('sha256')
    hasher.update(string)
    return hasher.digest('hex')
  }

  makeSecret (length = 5): string {
    return require('crypto').randomBytes(length).toString('hex')
  }

  stopAndRemoveTrack (mediaStream: MediaStreamLike): (track: any) => void {
    return (track: any) => {
      track.stop()
      mediaStream.removeTrack(track)
    }
  }

  stopMediaStream (mediaStream: MediaStreamLike | null | undefined): void {
    if (!mediaStream) {
      return
    }

    mediaStream.getTracks().forEach((track) => {
      track.stop()
      mediaStream.removeTrack(track)
    })
  }

  getDaysFromEpoch (date: Date | number = new Date()): number {
    // 8.64e7 is no of milliseconds per day
    return Math.floor(Number(date) / 8.64e7)
  }

  getSecondsLeft (start: number, duration: number, timeNow?: number | Date): number {
    let now: number
    if (timeNow === undefined) {
      now = Date.now()
    } else if (timeNow instanceof Date) {
      now = timeNow.getTime()
    } else {
      now = timeNow
    }

    const timePassed = Math.floor((now - start) / 1000)
    return Math.max(0, duration - timePassed)
  }

  getDayStartSecs (dateObj: Date | number): number {
    const dayStartDate = new Date(dateObj)
    dayStartDate.setHours(0, 0, 0, 0)
    return dayStartDate.getTime() / 1000
  }

  getVarStringName (varObject: Record<string, unknown>): string {
    // Misc.getVarStringName({d}) returns 'd'
    return Object.keys(varObject)[0]
  }

  sleepAsync (ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms)
    })
  }

  getDuplicates<T> (array: T[]): T[] {
    const sortedArr = array.slice().sort()
    const results: T[] = []

    for (let i = 0; i < sortedArr.length - 1; i++) {
      if (sortedArr[i + 1] === sortedArr[i]) {
        results.push(sortedArr[i])
      }
    }

    return results
  }

  getTimePassed (): number {
    if (START_TIME === null) {
      START_TIME = getCounterTime()
    }

    return getCounterTime() - START_TIME
  }

  wildcardToRegExp (s: string): RegExp {
    return new RegExp(
      '^' + s.split(/\*+/).map(regExpEscape).join('.*') + '$'
    )
  }

  hasDuplicates<T> (array: T[]): boolean {
    return this.getDuplicates(array).length > 0
  }
}

export default new Misc()
