import { Effect } from "effect"
import type { Poll, Vote } from "./domain.ts"
import type { Snapshots } from "./snapshots.ts"
import type { Store } from "./store.ts"

/** Stores the vote. Returns what this person had chosen before. */
export const upsert = Effect.fn("ballots.upsert")(function*(store: Store, snapshots: Snapshots, poll: Poll, vote: Vote) {
  const ballots = store.ballotsOf(poll)
  const previous = ballots.get(vote.participant)
  ballots.set(vote.participant, vote.option)
  snapshots.forget(poll.slug)
  yield* Effect.annotateCurrentSpan({ "poll.slug": poll.slug, "ballots.stored": ballots.size, "vote.replaced": previous !== undefined })
  return previous
})
