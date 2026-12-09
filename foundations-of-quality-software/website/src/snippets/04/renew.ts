// @expect default 0
// The teaching function for section 04. StrykerJS runs on it when the site's captures are made
// (scripts/stryker-04.mjs); the tests are renew-a.test.ts, renew-a-plus.test.ts and renew-b.test.ts.

// #region fn
export type Loan = Readonly<{ renewals: number; daysOverdue: number; holds: number }>

/** A loan renews at most twice, never once it is more than 7 days overdue, and never while someone holds the book. */
export function canRenew(loan: Loan): boolean {
  if (loan.holds > 0) return false
  if (loan.renewals >= 2) return false
  return loan.daysOverdue <= 7
}
// #endregion
