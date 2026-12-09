import { Effect } from "effect"
import { Conflict, type Poll, type Vote } from "./domain.ts"
import type { Snapshots } from "./snapshots.ts"
import type { Store } from "./store.ts"

/** Moves the vote in the tally, unless somebody else's ballot landed in between. Two handlers must not both apply. */
export const apply = Effect.fn("tally.apply")(
  function*(store: Store, snapshots: Snapshots, poll: Poll, vote: Vote, previous: string | undefined) {
    const room = yield* snapshots.load(poll)
    const live = store.live(poll)
    yield* Effect.annotateCurrentSpan({ "poll.slug": poll.slug, "room.ballots": room.ballots, "room.live": live })
    if (live !== room.ballots) return yield* new Conflict()
    const tally = store.tallyOf(poll)
    if (previous !== undefined) tally.set(previous, (tally.get(previous) ?? 0) - 1)
    tally.set(vote.option, (tally.get(vote.option) ?? 0) + 1)
  }
)
