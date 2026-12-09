import { Context, Data, Effect } from "effect"

export class PollNotActive extends Data.TaggedError("PollNotActive")<{ readonly message: string }> {}
export class UnknownOption extends Data.TaggedError("UnknownOption")<{ readonly message: string }> {}

export interface Poll {
  readonly name: string
  readonly active: boolean
  readonly options: ReadonlyArray<string>
}

/** The workshop a request belongs to. */
export const Workshop = Context.Reference<string>("vote/Workshop", { defaultValue: () => "nobody's workshop" })

export class Ballots extends Context.Service<Ballots, {
  readonly save: (poll: string, participant: string, option: string) => Effect.Effect<void>
}>()("vote/Ballots") {}

export class Slides extends Context.Service<Slides, {
  /** Tells the slides of the current workshop that a poll moved. */
  readonly refresh: (poll: string) => Effect.Effect<void>
}>()("vote/Slides") {}

export class Dashboard extends Context.Service<Dashboard, {
  /** Counts a refused vote under the name of its error. */
  readonly refused: (name: string) => Effect.Effect<void>
}>()("vote/Dashboard") {}

// Arguments after the generator are applied to its result in order, as if with `.pipe(...)`.
const record = Effect.fn("record")(
  function*(poll: Poll, participant: string, option: string) {
    const ballots = yield* Ballots
    const slides = yield* Slides
    if (!poll.active) {
      return yield* new PollNotActive({ message: "This poll has closed, so your vote wasn't counted." })
    }
    if (!poll.options.includes(option)) {
      return yield* new UnknownOption({ message: "That is not an option on this poll. Pick another." })
    }
    yield* ballots.save(poll.name, participant, option)
    yield* slides.refresh(poll.name)
  },
  Effect.tapError((error) => Effect.flatMap(Dashboard, (dashboard) => dashboard.refused(error.name)))
)

/** The sentence on the voter's phone. */
export const reply = Effect.fn("reply")(
  function*(poll: Poll, participant: string, option: string) {
    yield* record(poll, participant, option)
    return "Your vote was counted."
  },
  Effect.catchTags({
    PollNotActive: (error) => Effect.succeed(error.message),
    UnknownOption: (error) => Effect.succeed(error.message)
  })
)
