import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Attr } from "../src/server/Telemetry.ts"
import * as TestApp from "./TestApp.ts"

describe("Logs", () => {
  it.effect("every rejected request logs a warning naming the gate and the reason", () =>
    Effect.gen(function*() {
      const logs: Array<TestApp.LogEntry> = []
      const { fetchRaw } = yield* TestApp.makeAppWith({ logs })

      yield* fetchRaw("/api/participant/snapshot")
      yield* fetchRaw("/api/deck/join", { headers: { authorization: "Basic x" } })

      assert.deepStrictEqual(
        logs.map((log) => ({
          level: log.level,
          message: log.message,
          annotations: log.annotations
        })),
        [
          {
            level: "Warn",
            message: ["Authentication rejected"],
            annotations: {
              [Attr.authGate]: "participant",
              [Attr.authReason]: "missing"
            }
          },
          {
            level: "Warn",
            message: ["Authentication rejected"],
            annotations: {
              [Attr.authGate]: "presenterToken",
              [Attr.authReason]: "malformed"
            }
          }
        ]
      )
    }))

  it.effect("logs written while serving a request name who made it", () =>
    Effect.gen(function*() {
      const logs: Array<TestApp.LogEntry> = []
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeAppWith({
        logs
      })
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      yield* facilitator.changeJoinCode({ payload: { joinCode: "second-code" } })

      yield* Effect.flip(ada.participant.getSnapshot())

      const [signedOut] = logs
      assert.strictEqual(logs.length, 1)
      assert.deepStrictEqual(signedOut?.message, ["Authentication rejected"])
      assert.strictEqual(signedOut?.annotations[Attr.actor], "participant")
      assert.isString(signedOut?.annotations[Attr.participantId])
      assert.strictEqual(signedOut?.annotations[Attr.joinCodeVersion], 1)
      assert.strictEqual(
        signedOut?.annotations[Attr.authReason],
        "joinCodeChanged"
      )
    }))
})
