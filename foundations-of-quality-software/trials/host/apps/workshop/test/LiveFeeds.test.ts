import { SqliteClient } from "@effect/sql-sqlite-node"
import { assert, describe, it } from "@effect/vitest"
import {
  JoinCodeVersion,
  type Participant,
  ParticipantId,
  type ParticipantSnapshot
} from "@workshop/domain"
import { Deferred, Effect, Layer, Stream } from "effect"
import { TestClock } from "effect/testing"
import * as LiveUpdates from "../src/server/LiveUpdates.ts"
import * as WorkshopRoom from "../src/server/WorkshopRoom.ts"
import * as TestApp from "./TestApp.ts"

const RoomLayer = WorkshopRoom.WorkshopRoomLayer.pipe(
  Layer.provide(SqliteClient.layer({ filename: ":memory:" })),
  Layer.provide(TestApp.TestConfigLayer),
  Layer.orDie
)

const makeLive = Effect.gen(function*() {
  const room = yield* WorkshopRoom.WorkshopRoom
  const scope = yield* Effect.scope
  const live = yield* LiveUpdates.make({
    room,
    schedule: (effect) => Effect.asVoid(Effect.forkIn(effect, scope))
  })
  return { room, live }
})

const participant = (id: string): Participant => ({
  id: ParticipantId.make(id),
  joinCodeVersion: JoinCodeVersion.make(1)
})

const waitUntil = (condition: () => boolean) =>
  Effect.gen(function*() {
    for (let i = 0; i < 1000 && !condition(); i++) {
      yield* Effect.yieldNow
    }
    assert.isTrue(condition())
  })

describe("Live feeds", () => {
  it.effect("a stream that can't keep up gets only the newest 8 snapshots after its first", () =>
    Effect.gen(function*() {
      const { room, live } = yield* makeLive
      const presentation = yield* room.createPresentation({ title: "Talk" })
      const poll = yield* room.addMultipleChoicePoll({
        presentationId: presentation.id,
        question: "Tabs or spaces?",
        options: ["Tabs", "Spaces"]
      })
      yield* room.activatePoll(poll.id)
      yield* TestClock.adjust(LiveUpdates.BATCH_WINDOW)
      const stream = yield* live.poll(poll.id)
      const gate = yield* Deferred.make<void>()
      const totals: Array<number> = []
      yield* Stream.runForEach(stream, (message) => {
        totals.push(message.snapshot.total)
        return totals.length === 1 ? Deferred.await(gate) : Effect.void
      }).pipe(Effect.forkScoped)
      yield* waitUntil(() => totals.length === 1)

      for (let i = 0; i < 10; i++) {
        yield* room.respond({
          participant: participant(`voter-${i}`),
          pollId: poll.id,
          response: { optionId: poll.options[0]!.id }
        })
        yield* TestClock.adjust(LiveUpdates.BATCH_WINDOW)
      }
      yield* Deferred.succeed(gate, undefined)
      yield* waitUntil(() => totals.length === 9)
      yield* Effect.yieldNow

      assert.deepStrictEqual(totals, [0, 3, 4, 5, 6, 7, 8, 9, 10])
    }).pipe(Effect.scoped, Effect.provide(RoomLayer)))

  it.effect("a stream whose subject went away after the up-front check ends without a message", () =>
    Effect.gen(function*() {
      const { room, live } = yield* makeLive
      const presentation = yield* room.createPresentation({ title: "Talk" })
      const poll = yield* room.addMultipleChoicePoll({
        presentationId: presentation.id,
        question: "Tabs or spaces?",
        options: ["Tabs", "Spaces"]
      })
      const ada = participant("ada")
      const pollStream = yield* live.poll(poll.id)
      const presenterStream = yield* live.presentation(presentation.id)
      const adaStream = yield* live.participant(ada)

      yield* room.changeJoinCode("another-code")
      yield* room.deletePresentation(presentation.id)

      assert.deepStrictEqual(
        [
          yield* Stream.runCollect(pollStream),
          yield* Stream.runCollect(presenterStream),
          yield* Stream.runCollect(adaStream)
        ].map((messages) => messages.length),
        [0, 0, 0]
      )
    }).pipe(Effect.scoped, Effect.provide(RoomLayer)))

  it.effect("a change is held for exactly the batch window of 150 milliseconds", () =>
    Effect.gen(function*() {
      const { room, live } = yield* makeLive
      const presentation = yield* room.createPresentation({ title: "Talk" })
      const poll = yield* room.addMultipleChoicePoll({
        presentationId: presentation.id,
        question: "Tabs or spaces?",
        options: ["Tabs", "Spaces"]
      })
      const statuses: Array<string> = []
      yield* Stream.runForEach(
        yield* live.poll(poll.id),
        (message) => Effect.sync(() => statuses.push(message.snapshot.status))
      ).pipe(Effect.forkScoped)
      yield* waitUntil(() => statuses.length === 1)

      yield* room.activatePoll(poll.id)
      yield* TestClock.adjust("149 millis")
      for (let i = 0; i < 20; i++) yield* Effect.yieldNow
      const beforeWindow = [...statuses]
      yield* TestClock.adjust("1 millis")
      yield* waitUntil(() => statuses.length === 2)

      assert.deepStrictEqual(beforeWindow, ["draft"])
      assert.deepStrictEqual(statuses, ["draft", "active"])
    }).pipe(Effect.scoped, Effect.provide(RoomLayer)))

  it.effect("a change made while a new stream reads its first snapshot still reaches that stream", () =>
    Effect.gen(function*() {
      const realRoom = yield* WorkshopRoom.WorkshopRoom
      const scope = yield* Effect.scope
      const flushed = yield* Deferred.make<void>()
      let resultsReads = 0
      let duringFirstRead: Effect.Effect<void> = Effect.void
      // The second read of the Poll's results is the stream's first snapshot
      // (the first is the up-front check). Right after it is read, the
      // Facilitator activates the Poll and the batch goes out, before the read
      // returns to the stream.
      const room: WorkshopRoom.WorkshopRoom["Service"] = {
        ...realRoom,
        getResults: (pollId) =>
          Effect.tap(realRoom.getResults(pollId), () => {
            resultsReads++
            return resultsReads === 2 ? duringFirstRead : Effect.void
          })
      }
      const live = yield* LiveUpdates.make({
        room,
        schedule: (effect) =>
          Effect.asVoid(
            Effect.forkIn(
              Effect.ensuring(effect, Deferred.succeed(flushed, undefined)),
              scope
            )
          )
      })
      const presentation = yield* room.createPresentation({ title: "Talk" })
      const poll = yield* room.addMultipleChoicePoll({
        presentationId: presentation.id,
        question: "Tabs or spaces?",
        options: ["Tabs", "Spaces"]
      })
      duringFirstRead = Effect.gen(function*() {
        yield* room.activatePoll(poll.id)
        yield* TestClock.adjust(LiveUpdates.BATCH_WINDOW)
        yield* Deferred.await(flushed)
      }).pipe(Effect.orDie)

      const statuses: Array<string> = []
      yield* Stream.runForEach(
        yield* live.poll(poll.id),
        (message) => Effect.sync(() => statuses.push(message.snapshot.status))
      ).pipe(Effect.forkScoped)
      yield* waitUntil(() => statuses.length === 2)

      assert.strictEqual(resultsReads, 3)
      assert.deepStrictEqual(statuses, ["draft", "active"])
    }).pipe(Effect.scoped, Effect.provide(RoomLayer)))

  it.effect("a Response's snapshot shows that vote and nothing a listener changes after the commit", () =>
    Effect.gen(function*() {
      const room = yield* WorkshopRoom.WorkshopRoom
      const ada = participant("ada")
      const presentation = yield* room.createPresentation({ title: "Talk" })
      const first = yield* room.addMultipleChoicePoll({
        presentationId: presentation.id,
        question: "Tabs or spaces?",
        options: ["Tabs", "Spaces"]
      })
      const next = yield* room.addMultipleChoicePoll({
        presentationId: presentation.id,
        question: "Vim or Emacs?",
        options: ["Vim", "Emacs"]
      })
      yield* room.activatePoll(first.id)
      const atCommit: Array<ParticipantSnapshot> = []
      // Moves the room on to the next Poll as soon as Ada's vote commits.
      yield* room.onChange((change) =>
        change._tag === "ResponseChanged" && change.poll.pollId === first.id
          ? Effect.gen(function*() {
            atCommit.push(yield* room.getParticipantSnapshot(ada))
            yield* room.activatePoll(next.id)
          }).pipe(Effect.orDie)
          : Effect.void
      )

      const snapshot = yield* room.respond({
        participant: ada,
        pollId: first.id,
        response: { optionId: first.options[0]!.id }
      })
      const later = yield* room.getParticipantSnapshot(ada)

      assert.strictEqual(atCommit.length, 1)
      assert.deepStrictEqual(snapshot, atCommit[0])
      assert.strictEqual(snapshot.activePoll?.id, first.id)
      assert.deepStrictEqual(TestApp.responseOf(snapshot), {
        pollId: first.id,
        optionId: first.options[0]!.id
      })
      assert.strictEqual(later.activePoll?.id, next.id)
      assert.isAbove(later.revision, snapshot.revision)
    }).pipe(Effect.scoped, Effect.provide(RoomLayer)))
})
