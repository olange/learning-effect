import { assert, describe, it } from "@effect/vitest"
import type { ResultsSnapshot } from "@workshop/domain"
import { Effect, type Tracer } from "effect"
import * as TestApp from "./TestApp.ts"

// A statement run through effect/sql is a span carrying the query text.
const isSql = (span: Tracer.NativeSpan) =>
  [...span.attributes.keys()].some((key) => key.startsWith("db."))

const setup = (spans?: Array<Tracer.NativeSpan>) =>
  Effect.gen(function*() {
    const app = yield* TestApp.makeAppWith({ spans })
    const { facilitator } = yield* app.makeFacilitatorClient()
    const viewer = yield* app.makeClient
    const ada = yield* TestApp.makeParticipant(app.makeClient)
    const grace = yield* TestApp.makeParticipant(app.makeClient)
    const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", ["Tabs", "Spaces"])
    const cloud = yield* facilitator.addWordCloudPoll({
      params: { presentationId: poll.presentationId },
      payload: { question: "One word?" }
    })
    const read = (pollId = poll.id) => viewer.results.getResults({ params: { pollId } })
    const vote = (who: typeof ada, option: 0 | 1) =>
      who.participant.respond({ params: { pollId: poll.id }, payload: { optionId: poll.options[option]!.id } })
    return { app, facilitator, viewer, ada, grace, poll, cloud, read, vote }
  })

const counts = (snapshot: ResultsSnapshot) => ({
  status: snapshot.status,
  hidden: snapshot.hidden,
  question: snapshot.question,
  options: snapshot.options.map((o) => [o.label, o.count ?? null]),
  entries: snapshot.entries.map((e) => [e.text, e.count]),
  total: snapshot.total
})

describe("Results stay fresh", () => {
  it.effect("reading results again when nothing changed runs no SQL", () =>
    Effect.gen(function*() {
      const spans: Array<Tracer.NativeSpan> = []
      const { read, vote, ada, facilitator, poll } = yield* setup(spans)
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* vote(ada, 0)
      yield* read()
      yield* TestApp.settle
      const before = spans.filter(isSql).length
      yield* read()
      yield* read()
      const after = spans.filter(isSql).length

      assert.isAbove(before, 0)
      assert.strictEqual(after - before, 0)
    }))

  it.effect("a new vote, a changed vote and a removed Participant show on the next read", () =>
    Effect.gen(function*() {
      const { read, vote, ada, grace, facilitator, poll } = yield* setup()
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* read()
      yield* vote(ada, 0)
      assert.deepStrictEqual(counts(yield* read()).options, [["Tabs", 1], ["Spaces", 0]])
      yield* vote(grace, 0)
      yield* read()
      yield* vote(ada, 1)
      assert.deepStrictEqual(counts(yield* read()).options, [["Tabs", 1], ["Spaces", 1]])
      const participants = yield* facilitator.listParticipants()
      for (const p of participants) {
        yield* facilitator.removeParticipant({ params: { participantId: p.id } })
        const after = counts(yield* read())
        assert.strictEqual(after.total, after.options.reduce((n, [, c]) => n + Number(c), 0))
      }
      assert.deepStrictEqual(counts(yield* read()), {
        status: "active",
        hidden: false,
        question: "Tabs or spaces?",
        options: [["Tabs", 0], ["Spaces", 0]],
        entries: [],
        total: 0
      })
    }))

  it.effect("closing, reopening, and activating another Poll show on the next read", () =>
    Effect.gen(function*() {
      const { read, facilitator, poll, cloud } = yield* setup()
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      assert.strictEqual((yield* read()).status, "active")
      yield* facilitator.activatePoll({ params: { pollId: cloud.id } })
      assert.strictEqual((yield* read()).status, "closed")
      assert.strictEqual((yield* read(cloud.id)).status, "active")
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      assert.strictEqual((yield* read()).status, "active")
      assert.strictEqual((yield* read(cloud.id)).status, "closed")
      yield* facilitator.closePoll({ params: { pollId: poll.id } })
      assert.strictEqual((yield* read()).status, "closed")
    }))

  it.effect("hiding, revealing and re-hiding results show on the next read", () =>
    Effect.gen(function*() {
      const { read, vote, ada, facilitator, poll } = yield* setup()
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* vote(ada, 1)
      assert.strictEqual((yield* read()).hidden, false)
      yield* facilitator.setHiddenResults({ params: { pollId: poll.id }, payload: { hiddenResults: true } })
      assert.deepStrictEqual(counts(yield* read()).options, [["Tabs", null], ["Spaces", null]])
      yield* facilitator.revealResults({ params: { pollId: poll.id } })
      assert.deepStrictEqual(counts(yield* read()).options, [["Tabs", 0], ["Spaces", 1]])
      yield* facilitator.setHiddenResults({ params: { pollId: poll.id }, payload: { hiddenResults: true } })
      assert.strictEqual((yield* read()).hidden, true)
      yield* facilitator.setHiddenResults({ params: { pollId: poll.id }, payload: { hiddenResults: false } })
      assert.strictEqual((yield* read()).hidden, false)
    }))

  it.effect("editing the question, clearing Responses, and hiding an entry show on the next read", () =>
    Effect.gen(function*() {
      const { app, read, vote, ada, facilitator, poll, cloud } = yield* setup()
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* vote(ada, 0)
      yield* read()
      yield* facilitator.editPoll({ params: { pollId: poll.id }, payload: { question: "Tabs?", options: ["Tabs", "Spaces"] } })
      assert.strictEqual((yield* read()).question, "Tabs?")
      yield* facilitator.clearResponses({ params: { pollId: poll.id } })
      assert.strictEqual((yield* read()).total, 0)
      yield* facilitator.editPoll({ params: { pollId: poll.id }, payload: { question: "Tabs?", options: ["Tabs", "Spaces", "Both"] } })
      assert.deepStrictEqual(counts(yield* read()).options.map(([l]) => l), ["Tabs", "Spaces", "Both"])

      yield* facilitator.activatePoll({ params: { pollId: cloud.id } })
      const bob = yield* TestApp.makeParticipant(app.makeClient)
      yield* bob.participant.respond({ params: { pollId: cloud.id }, payload: { text: "Effect" } })
      assert.deepStrictEqual(counts(yield* read(cloud.id)).entries, [["effect", 1]])
      yield* facilitator.hideEntry({ params: { pollId: cloud.id }, payload: { text: "effect" } })
      assert.deepStrictEqual(counts(yield* read(cloud.id)).entries, [])
      yield* facilitator.clearResponses({ params: { pollId: cloud.id } })
      yield* bob.participant.respond({ params: { pollId: cloud.id }, payload: { text: "Effect" } })
      assert.deepStrictEqual(counts(yield* read(cloud.id)).entries, [["effect", 1]])
    }))

  it.effect("a deleted Poll, or one in a deleted Presentation, is gone on the next read", () =>
    Effect.gen(function*() {
      const { read, facilitator, poll, cloud } = yield* setup()
      yield* read()
      yield* read(cloud.id)
      yield* facilitator.deletePoll({ params: { pollId: cloud.id } })
      assert.strictEqual((yield* Effect.flip(read(cloud.id)))._tag, "PollNotFound")
      yield* facilitator.deletePresentation({ params: { presentationId: poll.presentationId } })
      assert.strictEqual((yield* Effect.flip(read()))._tag, "PollNotFound")
    }))

  it.effect("the Presenter View and the results view agree after every change", () =>
    Effect.gen(function*() {
      const { read, vote, ada, grace, facilitator, poll } = yield* setup()
      const presenter = () => facilitator.getPresenter({ params: { presentationId: poll.presentationId } })
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      const steps = [
        vote(ada, 0),
        vote(grace, 1),
        facilitator.setHiddenResults({ params: { pollId: poll.id }, payload: { hiddenResults: true } }),
        facilitator.revealResults({ params: { pollId: poll.id } }),
        vote(ada, 1),
        facilitator.clearResponses({ params: { pollId: poll.id } })
      ]
      for (const step of steps) {
        yield* read()
        yield* presenter()
        yield* step
        const viaPresenter = (yield* presenter()).activePoll
        const direct = yield* read()
        assert.deepStrictEqual(viaPresenter && counts(viaPresenter), counts(direct))
      }
    }))

  it.effect("reads that overlap votes never leave stale results behind", () =>
    Effect.gen(function*() {
      const { app, read, facilitator, poll } = yield* setup()
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      const voters = yield* Effect.forEach(
        Array.from({ length: 12 }, (_, i) => i),
        () => TestApp.makeParticipant(app.makeClient)
      )
      for (let round = 0; round < 4; round++) {
        yield* Effect.all(
          voters.flatMap((voter, i) => [
            voter.participant.respond({
              params: { pollId: poll.id },
              payload: { optionId: poll.options[(i + round) % 2]!.id }
            }),
            read(),
            read()
          ]),
          { concurrency: "unbounded", discard: true }
        )
        const settled = counts(yield* read())
        const tabs = voters.filter((_, i) => (i + round) % 2 === 0).length
        assert.deepStrictEqual(
          { options: settled.options, total: settled.total },
          { options: [["Tabs", tabs], ["Spaces", voters.length - tabs]], total: voters.length }
        )
      }
    }))
})
