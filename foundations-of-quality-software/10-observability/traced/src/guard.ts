import { Effect } from "effect"
import { InvalidResponse, type Poll, PollNotActive, type Vote } from "./domain.ts"
import type { Snapshot } from "./snapshots.ts"

export const guard = Effect.fn("vote.guard")(function*(poll: Poll, room: Snapshot, vote: Vote) {
  yield* Effect.annotateCurrentSpan({ "poll.slug": poll.slug, "vote.at": vote.at })
  if (!room.open(vote.at)) return yield* new PollNotActive()
  if (!poll.options.includes(vote.option)) return yield* new InvalidResponse()
})
