import { Data, Effect } from "effect"

export interface Ballot {
  readonly participant: string
  readonly option: string
}

export interface Room {
  readonly active: boolean
  readonly options: ReadonlyArray<string>
  readonly removed: ReadonlySet<string>
  /** Writes one row. Throws when the database is down. */
  readonly save: (ballot: Ballot) => void
}

export const say = {
  counted: "Your vote was counted.",
  removed: "You are no longer in this workshop.",
  closed: "This poll has closed, so your vote wasn't counted.",
  invalid: "That is not an option on this poll. Pick another."
}

export class ParticipantRemoved extends Data.TaggedError("ParticipantRemoved")<{ readonly participant: string }> {}
export class PollNotActive extends Data.TaggedError("PollNotActive") {}
export class InvalidResponse extends Data.TaggedError("InvalidResponse")<{ readonly option: string }> {}

/** Stores one vote. A database failure is a defect, not a typed error. */
export function cast(
  room: Room,
  ballot: Ballot
): Effect.Effect<void, ParticipantRemoved | PollNotActive | InvalidResponse> {
  if (room.removed.has(ballot.participant)) return Effect.fail(new ParticipantRemoved({ participant: ballot.participant }))
  if (!room.active) return Effect.fail(new PollNotActive())
  if (!room.options.includes(ballot.option)) return Effect.fail(new InvalidResponse({ option: ballot.option }))
  return Effect.sync(() => room.save(ballot))
}

/** The sentence on the voter's phone. */
export function reply(room: Room, ballot: Ballot): Effect.Effect<string> {
  return cast(room, ballot).pipe(
    Effect.as(say.counted),
    Effect.catchTags({
      ParticipantRemoved: () => Effect.succeed(say.removed),
      PollNotActive: () => Effect.succeed(say.closed),
      InvalidResponse: () => Effect.succeed(say.invalid)
    })
  )
}
