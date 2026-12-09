import { assert, describe, it } from "@effect/vitest"
import { Effect, type Tracer } from "effect"
import * as TestApp from "./TestApp.ts"

// Does a live-update batch fill the results cache, so the next read runs no SQL?
const isSql = (span: Tracer.NativeSpan) => [...span.attributes.keys()].some((key) => key.startsWith("db."))

describe("live batch and cache", () => {
  it.effect("after a vote and its live batch, reading results runs no SQL", () =>
    Effect.gen(function*() {
      const spans: Array<Tracer.NativeSpan> = []
      const app = yield* TestApp.makeAppWith({ spans })
      const client = yield* app.makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(client.facilitator, "Tabs?", ["Tabs", "Spaces"])
      yield* client.facilitator.activatePoll({ params: { pollId: poll.id } })
      const viewer = yield* app.makeClient
      yield* TestApp.follow(viewer.live.poll({ params: { pollId: poll.id } }))
      yield* TestApp.settle
      const ada = yield* TestApp.makeParticipant(app.makeClient)
      yield* ada.participant.respond({ params: { pollId: poll.id }, payload: { optionId: poll.options[0]!.id } })
      yield* TestApp.settle
      const before = spans.filter(isSql).length
      yield* viewer.results.getResults({ params: { pollId: poll.id } })
      const after = spans.filter(isSql).length
      assert.strictEqual(after - before, 0)
    }))
})
