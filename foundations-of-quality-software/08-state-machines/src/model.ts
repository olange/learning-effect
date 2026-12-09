export type PollId = 1 | 2
export type ParticipantId = "ada" | "ben"
export type Status = "draft" | "active" | "closed"

export type Command =
  | { readonly _tag: "Activate"; readonly pollId: PollId }
  | { readonly _tag: "Close"; readonly pollId: PollId }
  | { readonly _tag: "Respond"; readonly participantId: ParticipantId; readonly pollId: PollId; readonly option: number }

/** Idle: there was nothing to do. Rejected: the vote was refused. Updated: the room changed. */
export type Result = "Idle" | "Rejected" | "Updated"

/**
 * What the rules decide a command means, before anything changes. `decide` makes one from the room and a command.
 * `evolve` applies it.
 */
export type Decision =
  | { readonly _tag: "Ignored" }
  | { readonly _tag: "Refused" }
  | {
    readonly _tag: "Opened"
    readonly pollId: PollId
    /** The other polls that were active, which opening this one closes. */
    readonly closing: ReadonlyArray<PollId>
  }
  | { readonly _tag: "Closed"; readonly pollId: PollId }
  | { readonly _tag: "Voted"; readonly pollId: PollId; readonly participantId: ParticipantId; readonly option: number }

/** What the person who sent the command is told. */
export function resultOf(decision: Decision): Result {
  return decision._tag === "Ignored" ? "Idle" : decision._tag === "Refused" ? "Rejected" : "Updated"
}

export interface Room {
  readonly status: Readonly<Record<PollId, Status>>
  /** `${pollId}:${participantId}` to the option that person chose. */
  readonly votes: Readonly<Record<string, number>>
  /** Goes up by one with every change. */
  readonly revision: number
}

/** What one person's phone shows. */
export interface View {
  readonly poll: PollId | undefined
  readonly option: number | undefined
  readonly revision: number
}

export interface Tally {
  readonly total: number
  readonly counts: Readonly<Record<number, number>>
}

export const pollIds: ReadonlyArray<PollId> = [1, 2]
export const participants: ReadonlyArray<ParticipantId> = ["ada", "ben"]
export const options: Readonly<Record<PollId, ReadonlyArray<number>>> = { 1: [10, 11], 2: [20, 21] }

export const initial: Room = { status: { 1: "draft", 2: "draft" }, votes: {}, revision: 0 }

export function view(room: Room, who: ParticipantId): View {
  const poll = pollIds.find((id) => room.status[id] === "active")
  return { poll, option: poll && room.votes[`${poll}:${who}`], revision: room.revision }
}

export function tally(room: Room, pollId: PollId): Tally {
  const votes = participants.map((who) => room.votes[`${pollId}:${who}`]).filter((option) => option !== undefined)
  const counts = Object.fromEntries(options[pollId].map((option) => [option, votes.filter((vote) => vote === option).length]))
  return { total: votes.length, counts }
}
