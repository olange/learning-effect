/**
 * Counts every SQL statement the app runs, at the SQLite driver.
 *
 * The app uses `node:sqlite` (through `@effect/sql-sqlite-node`). Every statement
 * goes through a `StatementSync` method or `DatabaseSync.exec`, whatever code
 * issues it, so wrapping those counts all SQL without depending on how an
 * implementation is structured. Import this module before the app runs.
 */
import { DatabaseSync, StatementSync } from "node:sqlite"
import { Effect } from "effect"

const executed: Array<string> = []

const wrap = (
  proto: object,
  name: string,
  sqlOf: (self: unknown, args: ReadonlyArray<unknown>) => string
) => {
  const original: unknown = Reflect.get(proto, name)
  if (typeof original !== "function") {
    throw new TypeError(`node:sqlite has no ${name} to count SQL with`)
  }
  Reflect.set(proto, name, function(this: unknown, ...args: Array<unknown>) {
    executed.push(sqlOf(this, args))
    return Reflect.apply(original, this, args)
  })
}

for (const name of ["all", "get", "run", "iterate"]) {
  wrap(
    StatementSync.prototype,
    name,
    (self) => (self instanceof StatementSync ? self.sourceSQL : "<statement>")
  )
}
wrap(
  DatabaseSync.prototype,
  "exec",
  (_self, args) => (typeof args[0] === "string" ? args[0] : "<exec>")
)

const tidy = (sql: string) => sql.replace(/\s+/g, " ").trim()

/** Runs `effect` and returns its value with the SQL statements run meanwhile. */
export const sqlDuring = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function*() {
    const start = yield* Effect.sync(() => executed.length)
    const value = yield* effect
    const statements = yield* Effect.sync(() =>
      executed.slice(start).map(tidy)
    )
    return { value, statements }
  })

export const describeSql = (statements: ReadonlyArray<string>) =>
  statements.length === 0
    ? "no SQL"
    : `${statements.length} SQL statement(s):\n  ${statements.join("\n  ")}`
