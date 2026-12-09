export type Choice = "a" | "b"

export interface Counts {
  readonly a: number
  readonly b: number
}

export interface Ballot {
  readonly status: "open" | "closed"
  readonly counts: Counts
}

export interface Receipt {
  readonly accepted: boolean
  readonly counts: Counts
}

export function cast(ballot: Ballot, choice: Choice): Receipt {
  const counts = { ...ballot.counts, [choice]: ballot.counts[choice] + 1 }
  return { accepted: true, counts }
}
