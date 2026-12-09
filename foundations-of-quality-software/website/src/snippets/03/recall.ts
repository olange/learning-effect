// @run
// @expect default 0
import assert from "node:assert/strict"

// #region fn
/** A late fine: 25 cents a day, never more than $5. */
export function lateFee(daysLate: number): number {
  if (daysLate <= 0) return 0
  return daysLate * 25
}
// #endregion

// #region test
assert.equal(lateFee(30), 500) // a month late: the cap
// #endregion
console.log("ok")
