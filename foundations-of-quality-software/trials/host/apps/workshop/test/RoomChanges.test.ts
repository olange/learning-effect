import { SqliteClient } from "@effect/sql-sqlite-node"
import { assert, describe, it } from "@effect/vitest"
import { Cause, Effect, Exit, Layer, Logger } from "effect"
import { Migrator, SqlClient } from "effect/sql"
import { migrations } from "../src/server/migrations/index.ts"
import {
  RoomChanges,
  RoomChangesLayer,
  WorkshopChange
} from "../src/server/RoomChanges.ts"

const TestLayer = RoomChangesLayer.pipe(
  Layer.provideMerge(
    Layer.effectDiscard(
      Migrator.make({})({ loader: Migrator.fromRecord(migrations) })
    )
  ),
  Layer.provideMerge(SqliteClient.layer({ filename: ":memory:" })),
  Layer.orDie
)

describe("Room changes", () => {
  it.effect("listeners hear a change only once its transaction commits, and never after a rollback", () =>
    Effect.gen(function*() {
      const changes = yield* RoomChanges
      const heard: Array<string> = []
      yield* changes.onChange((change) =>
        Effect.sync(() => heard.push(change._tag))
      )

      yield* changes
        .transaction(
          Effect.andThen(
            changes.record(WorkshopChange.JoinCodeChanged()),
            Effect.fail("refused")
          )
        )
        .pipe(Effect.flip)
      const afterRollback = yield* changes.currentRevision

      const heardBeforeCommit = yield* changes.transaction(
        Effect.gen(function*() {
          yield* changes.record(WorkshopChange.JoinCodeChanged())
          yield* changes.record(WorkshopChange.JoinCodeChanged())
          return [...heard]
        })
      )

      assert.deepStrictEqual(
        {
          afterRollback,
          heardBeforeCommit,
          heard,
          revision: yield* changes.currentRevision
        },
        {
          afterRollback: 0,
          heardBeforeCommit: [],
          heard: ["JoinCodeChanged", "JoinCodeChanged"],
          // One bump per transaction, however many changes it records.
          revision: 1
        }
      )
    }).pipe(Effect.scoped, Effect.provide(TestLayer)))

  it.effect("a failing listener is logged and doesn't stop the others or the change", () =>
    Effect.gen(function*() {
      const changes = yield* RoomChanges
      const heard: Array<string> = []
      const logged: Array<unknown> = []
      yield* changes.onChange(() => Effect.die(new Error("listener broke")))
      yield* changes.onChange((change) =>
        Effect.sync(() => heard.push(change._tag))
      )

      const exit = yield* changes
        .transaction(changes.record(WorkshopChange.JoinCodeChanged()))
        .pipe(
          Effect.exit,
          Effect.provide(
            Logger.layer([
              Logger.make((options) => {
                logged.push(options.message)
              })
            ])
          )
        )

      assert.isTrue(Exit.isSuccess(exit))
      assert.deepStrictEqual(heard, ["JoinCodeChanged"])
      assert.deepStrictEqual(logged, [["A Workshop change listener failed"]])
    }).pipe(Effect.scoped, Effect.provide(TestLayer)))

  it.effect("an SQL error inside a transaction is a defect, not a failure", () =>
    Effect.gen(function*() {
      const changes = yield* RoomChanges
      const sql = yield* SqlClient.SqlClient

      const exit = yield* Effect.exit(
        changes.transaction(sql`SELECT * FROM no_such_table`)
      )

      assert.isTrue(Exit.isFailure(exit))
      assert.isTrue(Exit.isFailure(exit) && Cause.hasDies(exit.cause))
      assert.isFalse(Exit.isFailure(exit) && Cause.hasFails(exit.cause))
    }).pipe(Effect.provide(TestLayer)))
})
