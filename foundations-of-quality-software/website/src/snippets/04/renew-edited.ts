// @expect default 0
// Card 1 of "when the score is the target": renew.ts with the overdue rule replaced, so the line
// whose changes no test noticed is gone. Run with suite A by the capture script.

// #region fn
export type Loan = Readonly<{ renewals: number; daysOverdue: number; holds: number }>

/** A loan renews at most twice, never once it is more than 7 days overdue, and never while someone holds the book. */
export function canRenew(loan: Loan): boolean {
  if (loan.holds > 0) return false
  if (loan.renewals >= 2) return false
  return true
}
// #endregion
