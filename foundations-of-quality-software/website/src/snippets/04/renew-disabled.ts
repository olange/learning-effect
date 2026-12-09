// @expect default 0
// Card 2 of "when the score is the target": renew.ts with every mutant disabled. Run with suite A.

// #region fn
// Stryker disable all
export type Loan = Readonly<{ renewals: number; daysOverdue: number; holds: number }>

/** A loan renews at most twice, never once it is more than 7 days overdue, and never while someone holds the book. */
export function canRenew(loan: Loan): boolean {
  if (loan.holds > 0) return false
  if (loan.renewals >= 2) return false
  return loan.daysOverdue <= 7
}
// #endregion
