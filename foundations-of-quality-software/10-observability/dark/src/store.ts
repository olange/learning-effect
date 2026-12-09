import type { Poll } from "./domain.ts"

/** The database: one ballot per person per poll, and the tally the slides read. */
export class Store {
  readonly ballots = new Map<number, Map<string, string>>()
  readonly tallies = new Map<number, Map<string, number>>()

  ballotsOf(poll: Poll): Map<string, string> {
    const ballots = this.ballots.get(poll.id) ?? new Map<string, string>()
    this.ballots.set(poll.id, ballots)
    return ballots
  }

  tallyOf(poll: Poll): Map<string, number> {
    const tally = this.tallies.get(poll.id) ?? new Map<string, number>()
    this.tallies.set(poll.id, tally)
    return tally
  }

  /** How many ballots the database holds at this instant. */
  live(poll: Poll): number {
    return this.ballotsOf(poll).size
  }
}
