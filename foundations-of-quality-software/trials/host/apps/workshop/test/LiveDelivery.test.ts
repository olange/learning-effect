import { assert, describe, it } from "@effect/vitest"
import {
  type ParticipantSnapshot,
  PollId,
  PresentationId,
  type PresenterSnapshot,
  type ResultsSnapshot
} from "@workshop/domain"
import { Effect, Stream, type Tracer } from "effect"
import { Attr } from "../src/server/Telemetry.ts"
import * as TestApp from "./TestApp.ts"

const snapshots = <S>(messages: ReadonlyArray<{ readonly snapshot: S }>) =>
  messages.map((message) => message.snapshot)

const activeIds = (messages: ReadonlyArray<{ readonly snapshot: ParticipantSnapshot }>) =>
  snapshots(messages).map((snapshot) => snapshot.activePoll?.id ?? null)

const ended = <A, E>(stream: Stream.Stream<A, E>) =>
  Effect.gen(function*() {
    const reading = yield* Stream.runCollect(stream).pipe(Effect.forkScoped)
    yield* TestApp.delivered
    return () => reading.pollUnsafe() !== undefined
  })

describe("Live delivery", () => {
  it.effect("a change reaches only the Presenter View of the Presentation it touched", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const facilitatorClient = yield* makeFacilitatorClient()
      const { facilitator } = facilitatorClient
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const elsewhere = yield* TestApp.addPoll(facilitator, "Elsewhere?", [
        "A",
        "B"
      ])
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle
      const otherPresenter = yield* TestApp.follow(
        facilitatorClient.live.presentation({
          params: { presentationId: elsewhere.presentationId }
        })
      )
      const otherResults = yield* TestApp.follow(
        ada.live.poll({ params: { pollId: elsewhere.id } })
      )

      yield* ada.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: poll.options[0]!.id }
      })
      yield* TestApp.settle

      assert.strictEqual((yield* otherPresenter.messages).length, 1)
      assert.strictEqual((yield* otherResults.messages).length, 1)
    }))

  it.effect("activating a Poll and a Response in the same batch still bring every Participant the new Poll", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const grace = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const adaStream = yield* TestApp.follow(ada.live.participant())

      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* grace.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: poll.options[0]!.id }
      })
      yield* TestApp.settle

      assert.deepStrictEqual(activeIds(yield* adaStream.messages), [
        null,
        poll.id
      ])
    }))

  it.effect("closing the Active Poll, or activating another, tells its results view and Participants", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const first = yield* TestApp.addPoll(facilitator, "First?", ["A", "B"])
      const second = yield* TestApp.addPoll(facilitator, "Second?", ["A", "B"])
      yield* facilitator.activatePoll({ params: { pollId: first.id } })
      yield* TestApp.settle
      const firstResults = yield* TestApp.follow(
        ada.live.poll({ params: { pollId: first.id } })
      )
      const secondResults = yield* TestApp.follow(
        ada.live.poll({ params: { pollId: second.id } })
      )
      const adaStream = yield* TestApp.follow(ada.live.participant())

      yield* facilitator.activatePoll({ params: { pollId: second.id } })
      yield* TestApp.settle
      yield* facilitator.closePoll({ params: { pollId: second.id } })
      yield* TestApp.settle

      const statuses = (messages: ReadonlyArray<{ readonly snapshot: ResultsSnapshot }>) =>
        snapshots(messages).map((snapshot) => snapshot.status)
      assert.deepStrictEqual(statuses(yield* firstResults.messages), [
        "active",
        "closed"
      ])
      assert.deepStrictEqual(statuses(yield* secondResults.messages), [
        "draft",
        "active",
        "closed"
      ])
      assert.deepStrictEqual(activeIds(yield* adaStream.messages), [
        first.id,
        second.id,
        null
      ])
    }))

  it.effect("deleting the Active Poll returns its Presenter View to the join screen", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const facilitatorClient = yield* makeFacilitatorClient()
      const { facilitator } = facilitatorClient
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle
      const presenter = yield* TestApp.follow(
        facilitatorClient.live.presentation({
          params: { presentationId: poll.presentationId }
        })
      )

      yield* facilitator.deletePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle

      assert.deepStrictEqual(
        snapshots<PresenterSnapshot>(yield* presenter.messages).map((
          snapshot
        ) => snapshot.activePoll?.pollId ?? null),
        [poll.id, null]
      )
    }))

  it.effect("deleting a Presentation ends the results streams of its Polls", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const viewer = yield* makeClient
      const first = yield* TestApp.addPoll(facilitator, "First?", ["A", "B"])
      const second = yield* facilitator.addWordCloudPoll({
        params: { presentationId: first.presentationId },
        payload: { question: "Second?" }
      })
      const firstEnded = yield* ended(
        yield* viewer.live.poll({ params: { pollId: first.id } })
      )
      const secondEnded = yield* ended(
        yield* viewer.live.poll({ params: { pollId: second.id } })
      )

      yield* facilitator.deletePresentation({
        params: { presentationId: first.presentationId }
      })
      yield* TestApp.delivered

      assert.deepStrictEqual([firstEnded(), secondEnded()], [true, true])
    }))

  it.effect("deleting a Presentation that doesn't hold the Active Poll leaves Participants alone", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const active = yield* TestApp.addPoll(facilitator, "Active?", ["A", "B"])
      const other = yield* TestApp.addPoll(facilitator, "Other?", ["A", "B"])
      yield* facilitator.activatePoll({ params: { pollId: active.id } })
      yield* TestApp.settle
      const adaStream = yield* TestApp.follow(ada.live.participant())
      const results = yield* TestApp.follow(
        ada.live.poll({ params: { pollId: active.id } })
      )

      yield* facilitator.deletePresentation({
        params: { presentationId: other.presentationId }
      })
      yield* TestApp.settle

      assert.strictEqual((yield* adaStream.messages).length, 1)
      assert.strictEqual((yield* results.messages).length, 1)
    }))

  it.effect("after the Join Code changes, a Participant who joins again gets a working stream", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const first = yield* TestApp.follow(ada.live.participant())
      yield* facilitator.changeJoinCode({ payload: { joinCode: "second-code" } })
      yield* TestApp.settle
      yield* first.close

      yield* ada.participant.join({ payload: { joinCode: "second-code" } })
      const second = yield* TestApp.follow(ada.live.participant())
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle

      assert.deepStrictEqual(activeIds(yield* second.messages), [null, poll.id])
    }))

  it.effect("hiding results reaches results views, but revealing results that aren't hidden sends nothing", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle
      const results = yield* TestApp.follow(
        ada.live.poll({ params: { pollId: poll.id } })
      )
      const before = yield* ada.results.getResults({
        params: { pollId: poll.id }
      })

      const revealed = yield* facilitator.revealResults({
        params: { pollId: poll.id }
      })
      yield* TestApp.settle
      const afterReveal = yield* ada.results.getResults({
        params: { pollId: poll.id }
      })
      const afterRevealMessages = (yield* results.messages).length
      yield* facilitator.setHiddenResults({
        params: { pollId: poll.id },
        payload: { hiddenResults: true }
      })
      yield* TestApp.settle

      assert.strictEqual(revealed.resultsVisibility, "shown")
      assert.strictEqual(afterReveal.revision, before.revision)
      assert.strictEqual(afterRevealMessages, 1)
      assert.deepStrictEqual(
        snapshots(yield* results.messages).map((snapshot) => snapshot.hidden),
        [false, true]
      )
    }))

  it.effect("removing a Participant sends the results without their Responses", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* ada.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: poll.options[0]!.id }
      })
      yield* TestApp.settle
      const [listed] = yield* facilitator.listParticipants()
      const stream = yield* TestApp.follow(
        ada.live.poll({ params: { pollId: poll.id } })
      )

      yield* facilitator.removeParticipant({
        params: { participantId: listed!.id }
      })
      yield* TestApp.settle

      assert.deepStrictEqual(
        snapshots(yield* stream.messages).map((snapshot) => snapshot.total),
        [1, 0]
      )
    }))

  it.effect("a Poll or Presentation found missing while refreshing ends its stream", () =>
    Effect.gen(function*() {
      let gone = false
      const spans: Array<Tracer.NativeSpan> = []
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeAppWith({
        spans,
        room: (room) => ({
          ...room,
          getResults: (pollId) =>
            gone
              ? Effect.flatMap(
                room.getResults(PollId.make(-1)),
                () => room.getResults(pollId)
              )
              : room.getResults(pollId),
          getPresenterSnapshot: (presentationId) =>
            gone
              ? Effect.flatMap(
                room.getPresenterSnapshot(PresentationId.make(-1)),
                () => room.getPresenterSnapshot(presentationId)
              )
              : room.getPresenterSnapshot(presentationId)
        })
      })
      const facilitatorClient = yield* makeFacilitatorClient()
      const { facilitator } = facilitatorClient
      const viewer = yield* makeClient
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const resultsEnded = yield* ended(
        yield* viewer.live.poll({ params: { pollId: poll.id } })
      )
      const presenterEnded = yield* ended(
        yield* facilitatorClient.live.presentation({
          params: { presentationId: poll.presentationId }
        })
      )

      gone = true
      yield* facilitator.editPoll({
        params: { pollId: poll.id },
        payload: { question: "Tabs or spaces?!", options: ["Tabs", "Spaces"] }
      })
      yield* TestApp.settle

      assert.deepStrictEqual([resultsEnded(), presenterEnded()], [true, true])
      const flush = spans.findLast((span) => span.name === "LiveUpdates.flush")!
      assert.strictEqual(
        flush.attributes.get(Attr.liveBatchSnapshotFailures),
        0
      )
    }))

  it.effect("a failed snapshot is logged with what it was for, and none of the request's annotations", () =>
    Effect.gen(function*() {
      let failing = false
      const logs: Array<TestApp.LogEntry> = []
      const spans: Array<Tracer.NativeSpan> = []
      const broke = Effect.die(new Error("broke"))
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeAppWith({
        logs,
        spans,
        room: (room) => ({
          ...room,
          getResults: (pollId) => failing ? broke : room.getResults(pollId),
          getPresenterSnapshot: (presentationId) =>
            failing ? broke : room.getPresenterSnapshot(presentationId),
          getParticipantSnapshots: (ids) =>
            failing ? broke : room.getParticipantSnapshots(ids)
        })
      })
      const facilitatorClient = yield* makeFacilitatorClient()
      const { facilitator } = facilitatorClient
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      yield* TestApp.follow(ada.live.poll({ params: { pollId: poll.id } }))
      yield* TestApp.follow(
        facilitatorClient.live.presentation({
          params: { presentationId: poll.presentationId }
        })
      )
      yield* TestApp.follow(ada.live.participant())

      failing = true
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle

      const errors = logs
        .filter((log) => log.level === "Error")
        .map((log): Record<string, unknown> => ({
          message: log.message[0],
          ...log.annotations
        }))
      assert.deepStrictEqual(errors, [
        {
          message: "Live participant snapshot failed",
          [Attr.liveRole]: "participant"
        },
        { message: "Live results snapshot failed", [Attr.pollId]: poll.id },
        {
          message: "Live presenter snapshot failed",
          [Attr.presentationId]: poll.presentationId
        }
      ])
      const flush = spans.findLast((span) => span.name === "LiveUpdates.flush")!
      assert.strictEqual(
        flush.attributes.get(Attr.liveBatchSnapshotFailures),
        3
      )
    }))

  it.effect("a batch reads Participant snapshots only when someone is following", () =>
    Effect.gen(function*() {
      const spans: Array<Tracer.NativeSpan> = []
      const { makeFacilitatorClient } = yield* TestApp.makeAppWith({ spans })
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])

      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle

      assert.isTrue(spans.some((span) => span.name === "LiveUpdates.flush"))
      assert.isFalse(
        spans.some((span) =>
          span.name === "WorkshopRoom.getParticipantSnapshots"
        )
      )
    }))

  it.effect("live messages carry the trace only when it is sampled, results messages included", () =>
    Effect.gen(function*() {
      const spans: Array<Tracer.NativeSpan> = []
      const { fetchRaw, makeClient, makeFacilitatorClient } = yield* TestApp
        .makeAppWith({ spans })
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const results = yield* TestApp.follow(
        (yield* makeClient).live.poll({ params: { pollId: poll.id } })
      )
      const unsampled = yield* fetchRaw(`/api/live/polls/${poll.id}`, {
        headers: {
          traceparent: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-00"
        }
      })
      const reader = unsampled.body!.getReader()
      const { value } = yield* Effect.promise(() => reader.read())
      yield* Effect.promise(() => reader.cancel())

      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle

      const firstEvent = new TextDecoder().decode(value)
      assert.include(firstEvent, "ResultsSnapshot")
      assert.notInclude(firstEvent, "traceparent")
      const [, update] = yield* results.messages
      const flush = spans.findLast((span) => span.name === "LiveUpdates.flush")!
      assert.strictEqual(
        update?.traceparent,
        `00-${flush.traceId}-${flush.spanId}-01`
      )
    }))

  it.effect("a Join Code change batched with another change still reaches every Presenter View", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const facilitatorClient = yield* makeFacilitatorClient()
      const { facilitator } = facilitatorClient
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const elsewhere = yield* facilitator.createPresentation({
        payload: { title: "Elsewhere" }
      })
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle
      const presenter = yield* TestApp.follow(
        facilitatorClient.live.presentation({
          params: { presentationId: elsewhere.id }
        })
      )

      yield* ada.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: poll.options[0]!.id }
      })
      yield* facilitator.changeJoinCode({ payload: { joinCode: "second-code" } })
      yield* TestApp.settle

      assert.deepStrictEqual(
        snapshots<PresenterSnapshot>(yield* presenter.messages).map((s) =>
          s.joinCode
        ),
        [TestApp.TEST_JOIN_CODE, "second-code"]
      )
    }))

  it.effect("a stream that closes while its snapshot is being read is skipped, and the batch still finishes", () =>
    Effect.gen(function*() {
      let closeDuringRead: Effect.Effect<void> = Effect.void
      const spans: Array<Tracer.NativeSpan> = []
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeAppWith({
        spans,
        room: (room) => ({
          ...room,
          getResults: (pollId) =>
            Effect.andThen(
              Effect.suspend(() => {
                const close = closeDuringRead
                closeDuringRead = Effect.void
                return close
              }),
              room.getResults(pollId)
            )
        })
      })
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const stream = yield* TestApp.follow(
        (yield* makeClient).live.poll({ params: { pollId: poll.id } })
      )

      closeDuringRead = stream.close
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle
      yield* TestApp.delivered

      const flush = spans.findLast((span) => span.name === "LiveUpdates.flush")!
      assert.strictEqual(
        flush.status._tag === "Ended" && flush.status.exit._tag,
        "Success"
      )
      assert.strictEqual(flush.attributes.get(Attr.liveBatchRecipientsPoll), 0)
    }))
})
