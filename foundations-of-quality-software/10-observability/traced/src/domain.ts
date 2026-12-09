import { Data } from "effect"

export interface Poll {
  readonly id: number
  readonly slug: string
  readonly options: ReadonlyArray<string>
  /** Minutes into the session. */
  readonly closesAt: number
}

export interface Vote {
  readonly pollId: number
  readonly participant: string
  readonly option: string
  readonly at: number
}

export class PollNotActive extends Data.TaggedError("PollNotActive")<{}> {}
export class InvalidResponse extends Data.TaggedError("InvalidResponse")<{}> {}
/** The room changed while this request was working on it. */
export class Conflict extends Data.TaggedError("Conflict")<{}> {}
