// @variant default: --allowImportingTsExtensions
// @expect default 0
import assert from "node:assert/strict"
import { test } from "node:test"
import { canRenew } from "./renew.ts"

// #region tests
const fine = { renewals: 0, daysOverdue: 0, holds: 0 }

test("renews a loan in good standing", () => {
  assert.equal(canRenew(fine), true)
})

test("one hold is enough to refuse", () => {
  assert.equal(canRenew({ ...fine, holds: 1 }), false)
})

// #region renewals
test("renews once more after one renewal, not after two", () => {
  assert.equal(canRenew({ ...fine, renewals: 1 }), true)
  assert.equal(canRenew({ ...fine, renewals: 2 }), false)
})
// #endregion

test("renews at 7 days overdue, not at 8", () => {
  assert.equal(canRenew({ ...fine, daysOverdue: 7 }), true)
  assert.equal(canRenew({ ...fine, daysOverdue: 8 }), false)
})
// #endregion
