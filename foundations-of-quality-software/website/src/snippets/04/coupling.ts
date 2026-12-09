// @run
// @expect default 0
// The coupling effect on canRenew: suite B's four tests, run on two single mutants and on the
// larger bug made by combining them. The page shows the versions and this file's output.

type Loan = Readonly<{ renewals: number; daysOverdue: number; holds: number }>

// #region versions
// A Version is one version of canRenew: a loan in, a yes or no out.
type Version = (loan: Loan) => boolean

// Mutant 1: ">= 2" became "> 2", so a third renewal is allowed.
const mutant1: Version = (loan) => !(loan.holds > 0) && !(loan.renewals > 2) && loan.daysOverdue <= 7
// Mutant 2: "<= 7" became "< 7", so a loan exactly 7 days overdue is refused.
const mutant2: Version = (loan) => !(loan.holds > 0) && !(loan.renewals >= 2) && loan.daysOverdue < 7
// A larger bug: both changes at once.
const both: Version = (loan) => !(loan.holds > 0) && !(loan.renewals > 2) && loan.daysOverdue < 7
// #endregion

const fine = { renewals: 0, daysOverdue: 0, holds: 0 }

/** Suite B's four tests, as checks: each returns true when the test passes. */
const suiteB: ReadonlyArray<readonly [string, (f: Version) => boolean]> = [
  ["renews a loan in good standing", (f) => f(fine) === true],
  ["one hold is enough to refuse", (f) => f({ ...fine, holds: 1 }) === false],
  ["renews once more after one renewal, not after two", (f) => f({ ...fine, renewals: 1 }) === true && f({ ...fine, renewals: 2 }) === false],
  ["renews at 7 days overdue, not at 8", (f) => f({ ...fine, daysOverdue: 7 }) === true && f({ ...fine, daysOverdue: 8 }) === false],
]

for (const [name, version] of [["mutant 1", mutant1], ["mutant 2", mutant2], ["both changes", both]] as const) {
  const failing = suiteB.filter(([, check]) => !check(version)).map(([test]) => test)
  console.log(`${name}: ${failing.length === 0 ? "survives, no test fails" : `killed, ${failing.length} of ${suiteB.length} tests fail (${failing.join("; ")})`}`)
}
