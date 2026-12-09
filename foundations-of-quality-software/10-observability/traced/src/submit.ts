import { Effect } from "effect"
import { upsert } from "./ballots.ts"
import type { Poll, Vote } from "./domain.ts"
import { guard } from "./guard.ts"
import { isRepeat } from "./repeats.ts"
import { Snapshots } from "./snapshots.ts"
import type { Store } from "./store.ts"
import { apply } from "./tally.ts"

/** Handles one POST /votes. Answers with the HTTP status. */
export const submit = Effect.fn("vote.submit")(function*(store: Store, polls: ReadonlyArray<Poll>, vote: Vote) {
  const status = yield* handle(store, polls, vote)
  yield* Effect.annotateCurrentSpan("http.response.status_code", status)
  return status
})

const handle = Effect.fnUntraced(
  function*(store: Store, polls: ReadonlyArray<Poll>, vote: Vote) {
    const poll = polls.find(({ id }) => id === vote.pollId)
    if (!poll) return 404
    const snapshots = new Snapshots(store)
    yield* guard(poll, yield* snapshots.load(poll), vote)
    if (isRepeat(store, vote)) return 200
    const previous = yield* upsert(store, snapshots, poll, vote)
    // On a conflict, the other handler has already counted both ballots.
    yield* apply(store, snapshots, poll, vote, previous).pipe(Effect.catchTag("Conflict", () => Effect.void))
    return 200
  },
  Effect.catchTags({
    PollNotActive: () => Effect.succeed(409),
    InvalidResponse: () => Effect.succeed(400)
  })
)
