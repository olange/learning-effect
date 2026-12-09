import { Cause, Effect, Exit, Layer } from "effect"
import { Ballots, Dashboard, reply, Slides, Workshop } from "./src/vote.ts"

/** One workshop, "Livorno". One good vote, one for an option that isn't there, one after the close. */
export function session() {
  const rows = []
  const refreshed = []
  const refused = []
  const edges = Layer.mergeAll(
    Layer.succeed(Ballots, { save: (_poll, who, option) => Effect.sync(() => void rows.push(`${who}=${option}`)) }),
    Layer.succeed(Slides, {
      refresh: (poll) => Effect.map(Workshop, (workshop) => void refreshed.push(`${poll} in ${workshop}`))
    }),
    Layer.succeed(Dashboard, { refused: (name) => Effect.sync(() => void refused.push(name)) })
  )
  const lunch = { name: "lunch", active: true, options: ["Pasta", "Pizza"] }
  const votes = {
    ada: reply(lunch, "ada", "Pasta"),
    ben: reply(lunch, "ben", "Sushi"),
    cleo: reply({ ...lunch, active: false }, "cleo", "Pizza")
  }
  return Effect.gen(function*() {
    const replies = {}
    for (const [name, vote] of Object.entries(votes)) {
      const exit = yield* Effect.exit(vote)
      replies[name] = Exit.isSuccess(exit) ? exit.value : `CRASH ${Cause.pretty(exit.cause).split("\n")[0]}`
    }
    // Work started on another runtime gets a moment to land.
    yield* Effect.promise(() => new Promise((done) => setTimeout(done, 20)))
    return { replies, rows, refreshed, refused }
  }).pipe(Effect.provide(edges), Effect.provideService(Workshop, "Livorno"))
}
