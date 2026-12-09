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

/** Stores one vote. */
export function cast(room: Room, ballot: Ballot): void {
  if (room.removed.has(ballot.participant)) throw new Error(say.removed)
  if (!room.active) throw new Error(say.closed)
  if (!room.options.includes(ballot.option)) throw new Error(say.invalid)
  room.save(ballot)
}

/** The sentence on the voter's phone. */
export function reply(room: Room, ballot: Ballot): string {
  try {
    cast(room, ballot)
    return say.counted
  } catch (error) {
    if (error instanceof Error && error.message === say.closed) return say.closed
    return "Something went wrong. Try again."
  }
}
