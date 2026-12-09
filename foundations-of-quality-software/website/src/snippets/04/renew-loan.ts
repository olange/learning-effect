// @expect default 0
// The larger teaching function for the triage beat. The capture script runs StrykerJS on it twice:
// as it is, and as renew-loan-marked.ts, with one survivor marked as equivalent.

// #region fn
export type Loan = Readonly<{ renewals: number; daysOverdue: number; holds: number }>

export type Answer = "renewed" | "on hold" | "renewed twice already" | "too overdue"

function decide(loan: Loan): Answer {
  if (loan.holds > 0) return "on hold"
  if (loan.renewals >= 2) return "renewed twice already"
  if (loan.daysOverdue > 7) return "too overdue"
  return "renewed"
}

const answers = new Map<string, Answer>()

/** canRenew's rules, with the reason for a refusal. Remembers each answer, and logs it. */
export function renewLoan(loan: Loan, log: (line: string) => void): Answer {
  const key = JSON.stringify(loan)
  let answer = answers.get(key)
  if (answer === undefined) {
    answer = decide(loan)
    answers.set(key, answer)
  }
  log(`renewal: ${answer}`)
  return answer
}
// #endregion
