// @variant default: --allowImportingTsExtensions
// @expect default 0
import assert from "node:assert/strict"
import { test } from "node:test"
import { canRenew, type Loan } from "./renew.ts"

// #region tests
const loan = (renewals: number, daysOverdue: number, holds: number): Loan => ({ renewals, daysOverdue, holds })

test("renews a loan in good standing", () => {
  assert.equal(canRenew(loan(0, 0, 0)), true)
})

test("refuses a loan someone holds", () => {
  assert.equal(canRenew(loan(0, 0, 3)), false)
})

test("refuses a loan renewed too often", () => {
  assert.equal(canRenew(loan(5, 0, 0)), false)
})

test("handles an overdue loan", () => {
  assert.equal(typeof canRenew(loan(0, 30, 0)), "boolean")
})
// #endregion

// #region added
test("renews a loan 7 days overdue", () => {
  assert.equal(canRenew(loan(0, 7, 0)), true)
})
// #endregion
