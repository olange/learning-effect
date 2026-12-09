// @expect default 0
// A second correct canRenew, written differently: the score-as-target cards run each test file on it.

// #region fn
export type Loan = Readonly<{ renewals: number; daysOverdue: number; holds: number }>

/** A loan renews at most twice, never once it is more than 7 days overdue, and never while someone holds the book. */
export function canRenew({ daysOverdue, renewals, holds }: Loan): boolean {
  const late = daysOverdue > 7
  const used = 2 <= renewals
  return !(late || used || holds !== 0)
}
// #endregion
