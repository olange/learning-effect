// @variant default: --allowImportingTsExtensions
// @expect default 0
import assert from "node:assert/strict"
import { test } from "node:test"
import { renewLoan } from "./renew-loan.ts"

// #region tests
const quiet = () => {}
const loan = { renewals: 0, daysOverdue: 0, holds: 0 }

test("renews a loan in good standing", () => {
  assert.equal(renewLoan(loan, quiet), "renewed")
})

test("not while someone holds the book", () => {
  assert.equal(renewLoan({ ...loan, holds: 1 }, quiet), "on hold")
})

test("not after two renewals", () => {
  assert.equal(renewLoan({ ...loan, renewals: 2 }, quiet), "renewed twice already")
  assert.equal(renewLoan({ ...loan, renewals: 1 }, quiet), "renewed")
})

test("not when a month overdue", () => {
  assert.equal(renewLoan({ ...loan, daysOverdue: 30 }, quiet), "too overdue")
})

test("logs the answer", () => {
  const lines: Array<string> = []
  renewLoan({ ...loan, holds: 2 }, (line) => lines.push(line))
  assert.equal(lines.length, 1)
})
// #endregion
