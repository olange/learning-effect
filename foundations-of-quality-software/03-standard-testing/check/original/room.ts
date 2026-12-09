import { Context, Effect, Layer, Stream, SubscriptionRef } from "effect"
import { DatabaseSync } from "node:sqlite"
import type { Results } from "./overlay.ts"

export class Database extends Context.Service<Database, { readonly sql: DatabaseSync }>()("room/Database") {
  static readonly memory = Layer.effect(
    Database,
    Effect.acquireRelease(
      Effect.sync(() => ({ sql: new DatabaseSync(":memory:") })),
      ({ sql }) => Effect.sync(() => sql.close())
    )
  )
}

export class Room extends Context.Service<Room, {
  /** One person, one vote. A second choice replaces the first. */
  readonly vote: (participant: string, option: string) => Effect.Effect<Results>
  readonly results: Effect.Effect<Results>
  /** The results now, then again after every vote. */
  readonly live: Stream.Stream<Results>
}>()("room/Room") {
  static readonly layer = (options: ReadonlyArray<string>) =>
    Layer.effect(
      Room,
      Effect.gen(function*() {
        const { sql } = yield* Database
        sql.exec(`
          CREATE TABLE votes (participant TEXT PRIMARY KEY, option TEXT NOT NULL);
          CREATE TABLE audit (id INTEGER PRIMARY KEY, participant TEXT NOT NULL, option TEXT NOT NULL);
        `)
        const results = Effect.sync((): Results => {
          const counts = Object.fromEntries(options.map((option) => [option, 0]))
          for (const row of sql.prepare("SELECT option, COUNT(*) AS votes FROM votes GROUP BY option").all()) {
            counts[String(row["option"])] = Number(row["votes"])
          }
          return { counts, total: Number(sql.prepare("SELECT COUNT(*) AS total FROM audit").get()?.["total"]) }
        })
        const latest = yield* SubscriptionRef.make(yield* results)
        const vote = Effect.fn("Room.vote")(function*(participant: string, option: string) {
          sql.prepare("INSERT INTO audit (participant, option) VALUES (?, ?)").run(participant, option)
          sql.prepare(
            "INSERT INTO votes VALUES (?, ?) ON CONFLICT (participant) DO UPDATE SET option = excluded.option"
          ).run(participant, option)
          const after = yield* results
          yield* SubscriptionRef.set(latest, after)
          return after
        })
        return { vote, results, live: SubscriptionRef.changes(latest) }
      })
    )
}
