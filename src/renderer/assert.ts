/**
 * Assertion used by the store and the rule classes. Kept dependency free so it
 * behaves the same in the renderer and in the tests.
 */
const assert = (condition: unknown): void => {
  if (!condition) {
    throw new Error('ASSERTION FAILED')
  }
}

export default assert
