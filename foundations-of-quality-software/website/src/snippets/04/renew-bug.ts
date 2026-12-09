// @expect default 0
// canRenew with a bug no StrykerJS mutant makes: it ignores the first hold. The score-as-target
// cards run each test file on it, to see whether the tests would catch a bug the score never saw.

// #region fn
export type Loan = Readonly<{ renewals: number; daysOverdue: number; holds: number }>

/** A loan renews at most twice, never once it is more than 7 days overdue, and never while someone holds the book. */
export function canRenew(loan: Loan): boolean {
  if (loan.holds > 1) return false
  if (loan.renewals >= 2) return false
  return loan.daysOverdue <= 7
}
// #endregion
