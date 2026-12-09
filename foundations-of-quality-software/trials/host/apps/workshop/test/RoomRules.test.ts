import { assert, describe, it } from "@effect/vitest"
import type { PollId } from "@workshop/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import * as TestApp from "./TestApp.ts"

type Facilitator = TestApp.ApiClient["facilitator"]

const addWordCloud = Effect.fnUntraced(
  function*(facilitator: Facilitator, question: string) {
    const presentation = yield* facilitator.createPresentation({
      payload: { title: question }
    })
    return yield* facilitator.addWordCloudPoll({
      params: { presentationId: presentation.id },
      payload: { question }
    })
  }
)

const resultsOf = (client: TestApp.ApiClient, pollId: PollId) =>
  client.results.getResults({ params: { pollId } })

describe("Room rules", () => {
  it.effect("a new Poll is a draft with no Responses and its results shown", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()

      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const cloud = yield* addWordCloud(facilitator, "One word?")

      for (const added of [poll, cloud]) {
        assert.strictEqual(added.status, "draft")
        assert.strictEqual(added.responseCount, 0)
        assert.strictEqual(added.resultsVisibility, "shown")
      }
    }))

  it.effect("editing a Poll can drop options, and leaves every other Poll as it was", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Best?", [
        "A",
        "B",
        "C"
      ])
      const other = yield* facilitator.addMultipleChoicePoll({
        params: { presentationId: poll.presentationId },
        payload: { question: "Other?", options: ["X", "Y", "Z"] }
      })

      const edited = yield* facilitator.editPoll({
        params: { pollId: poll.id },
        payload: { question: "Better?", options: ["A", "B"] }
      })
      const [listed] = yield* facilitator.listPresentations()

      assert.deepStrictEqual(
        edited.options,
        poll.options.slice(0, 2)
      )
      assert.deepStrictEqual(listed?.polls, [edited, other])
    }))

  it.effect("only the edited Poll's own Responses lock its options", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const answered = yield* TestApp.addPoll(facilitator, "Answered?", [
        "A",
        "B"
      ])
      const fresh = yield* TestApp.addPoll(facilitator, "Fresh?", ["A", "B"])
      yield* facilitator.activatePoll({ params: { pollId: answered.id } })
      yield* ada.participant.respond({
        params: { pollId: answered.id },
        payload: { optionId: answered.options[0]!.id }
      })

      const edited = yield* facilitator.editPoll({
        params: { pollId: fresh.id },
        payload: { question: "Fresh?", options: ["A", "B", "C"] }
      })

      assert.deepStrictEqual(
        edited.options.map((option) => option.label),
        ["A", "B", "C"]
      )
    }))

  it.effect("renaming a Presentation renames only that one", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const first = yield* facilitator.createPresentation({
        payload: { title: "First" }
      })
      const second = yield* facilitator.createPresentation({
        payload: { title: "Second" }
      })

      const renamed = yield* facilitator.renamePresentation({
        params: { presentationId: first.id },
        payload: { title: "  Renamed  " }
      })

      assert.strictEqual(renamed.title, "Renamed")
      assert.deepStrictEqual(
        (yield* facilitator.listPresentations()).map((p) => [p.id, p.title]),
        [
          [first.id, "Renamed"],
          [second.id, "Second"]
        ]
      )
    }))

  it.effect("clearing one Poll's Responses leaves other Polls' Responses and hidden entries", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const cleared = yield* addWordCloud(facilitator, "Cleared?")
      const kept = yield* addWordCloud(facilitator, "Kept?")
      for (const poll of [cleared, kept]) {
        yield* facilitator.activatePoll({ params: { pollId: poll.id } })
        for (const text of ["effect", "rude"]) {
          const participant = yield* TestApp.makeParticipant(makeClient)
          yield* participant.participant.respond({
            params: { pollId: poll.id },
            payload: { text }
          })
        }
        yield* facilitator.hideEntry({
          params: { pollId: poll.id },
          payload: { text: "rude" }
        })
      }

      yield* facilitator.clearResponses({ params: { pollId: cleared.id } })
      const keptResults = yield* resultsOf(ada, kept.id)

      assert.strictEqual(keptResults.total, 2)
      assert.deepStrictEqual(TestApp.entriesOf(keptResults), [
        { text: "effect", count: 1 }
      ])
      assert.strictEqual((yield* resultsOf(ada, cleared.id)).total, 0)
    }))

  it.effect("hiding an entry hides it only in its own Word Cloud, and hiding it twice is harmless", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const first = yield* addWordCloud(facilitator, "First?")
      const second = yield* addWordCloud(facilitator, "Second?")
      for (const [poll, text] of [[first, "effect"], [second, "effect"]] as const) {
        yield* facilitator.activatePoll({ params: { pollId: poll.id } })
        yield* ada.participant.respond({
          params: { pollId: poll.id },
          payload: { text }
        })
      }
      const grace = yield* TestApp.makeParticipant(makeClient)
      yield* grace.participant.respond({
        params: { pollId: second.id },
        payload: { text: "zio" }
      })

      yield* facilitator.hideEntry({
        params: { pollId: first.id },
        payload: { text: "effect" }
      })
      const again = yield* facilitator.hideEntry({
        params: { pollId: first.id },
        payload: { text: "effect" }
      })

      assert.deepStrictEqual(TestApp.entriesOf(again), [])
      assert.deepStrictEqual(
        TestApp.entriesOf(yield* resultsOf(ada, second.id)),
        [
          { text: "effect", count: 1 },
          { text: "zio", count: 1 }
        ]
      )
    }))

  it.effect("only a Word Cloud's entries can be hidden, and only a valid entry", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const cloud = yield* addWordCloud(facilitator, "One word?")

      const notWordCloud = yield* Effect.flip(
        facilitator.hideEntry({
          params: { pollId: poll.id },
          payload: { text: "tabs" }
        })
      )
      const blank = yield* Effect.flip(
        facilitator.hideEntry({
          params: { pollId: cloud.id },
          payload: { text: "   " }
        })
      )
      const tooLong = yield* Effect.flip(
        facilitator.hideEntry({
          params: { pollId: cloud.id },
          payload: { text: "x".repeat(41) }
        })
      )

      assert.strictEqual(notWordCloud._tag, "InvalidPoll")
      assert.deepStrictEqual(TestApp.reasonOf(notWordCloud), {
        _tag: "NotWordCloud"
      })
      for (const error of [blank, tooLong]) {
        assert.strictEqual(error._tag, "InvalidPoll")
        assert.deepStrictEqual(TestApp.reasonOf(error), {
          _tag: "EntryLength",
          max: 40
        })
      }
    }))

  it.effect("each Poll's results are hidden, revealed and shown again on their own", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const first = yield* TestApp.addPoll(facilitator, "First?", ["A", "B"])
      const second = yield* TestApp.addPoll(facilitator, "Second?", ["A", "B"])
      const third = yield* TestApp.addPoll(facilitator, "Third?", ["A", "B"])
      for (const poll of [first, second]) {
        yield* facilitator.setHiddenResults({
          params: { pollId: poll.id },
          payload: { hiddenResults: true }
        })
      }

      yield* facilitator.revealResults({ params: { pollId: first.id } })
      const visibility = () =>
        Effect.map(
          facilitator.listPresentations(),
          (presentations) =>
            presentations.flatMap((p) =>
              p.polls.map((poll) => poll.resultsVisibility)
            )
        )
      const afterReveal = yield* visibility()
      const shownAgain = yield* facilitator.setHiddenResults({
        params: { pollId: second.id },
        payload: { hiddenResults: false }
      })
      const afterShow = yield* visibility()

      assert.deepStrictEqual(afterReveal, ["revealed", "hidden", "shown"])
      assert.strictEqual(shownAgain.resultsVisibility, "shown")
      assert.deepStrictEqual(afterShow, ["revealed", "shown", "shown"])
      assert.isDefined(third)
    }))

  it.effect("a change to one Poll moves its results revision, not another Poll's", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const first = yield* TestApp.addPoll(facilitator, "First?", ["A", "B"])
      const second = yield* TestApp.addPoll(facilitator, "Second?", ["A", "B"])
      yield* facilitator.activatePoll({ params: { pollId: first.id } })
      const firstBefore = yield* resultsOf(ada, first.id)
      const secondBefore = yield* resultsOf(ada, second.id)

      yield* facilitator.editPoll({
        params: { pollId: second.id },
        payload: { question: "Second?!", options: ["A", "B"] }
      })

      assert.strictEqual(
        (yield* resultsOf(ada, first.id)).revision,
        firstBefore.revision
      )
      assert.isAbove(
        (yield* resultsOf(ada, second.id)).revision,
        secondBefore.revision
      )
    }))

  it.effect("a Participant's snapshot shows their own Response, never someone else's", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const grace = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })

      yield* ada.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: poll.options[0]!.id }
      })
      const graceBefore = yield* grace.participant.getSnapshot()
      const graceAnswer = yield* grace.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: poll.options[1]!.id }
      })
      const adaAfter = yield* ada.participant.getSnapshot()

      assert.isNull(graceBefore.response)
      assert.deepStrictEqual(TestApp.responseOf(graceAnswer), {
        pollId: poll.id,
        optionId: poll.options[1]!.id
      })
      assert.deepStrictEqual(TestApp.responseOf(adaAfter), {
        pollId: poll.id,
        optionId: poll.options[0]!.id
      })
    }))

  it.effect("Participants are listed most recently active first, then by id", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      const respond = (client: TestApp.ApiClient, index: number) =>
        client.participant.respond({
          params: { pollId: poll.id },
          payload: { optionId: poll.options[index]!.id }
        })
      const participants: Array<TestApp.ApiClient> = []
      for (let i = 0; i < 8; i++) {
        participants.push(yield* TestApp.makeParticipant(makeClient))
      }

      // Five at one second apart, then three at once, then the first again.
      for (const participant of participants.slice(0, 5)) {
        yield* TestClock.adjust("1 second")
        yield* respond(participant, 0)
      }
      yield* TestClock.adjust("1 second")
      for (const participant of participants.slice(5)) {
        yield* respond(participant, 0)
      }
      yield* TestClock.adjust("1 second")
      yield* respond(participants[0]!, 1)

      const listed = yield* facilitator.listParticipants()
      const times = listed.map((p) => p.lastActiveAt)
      const ties = listed.slice(1, 4).map((p) => p.id)

      assert.deepStrictEqual(times, [7000, 6000, 6000, 6000, 5000, 4000, 3000, 2000])
      assert.deepStrictEqual(ties, [...ties].sort())
      assert.strictEqual(
        (yield* participants[0]!.participant.getSnapshot()).response?.optionId,
        poll.options[1]!.id
      )
    }))

  it.effect("Word Cloud entries are listed by count, then alphabetically", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const cloud = yield* addWordCloud(facilitator, "One word?")
      yield* facilitator.activatePoll({ params: { pollId: cloud.id } })

      for (const text of ["zio", "cats", "effect", "effect", "arrows"]) {
        const participant = yield* TestApp.makeParticipant(makeClient)
        yield* participant.participant.respond({
          params: { pollId: cloud.id },
          payload: { text }
        })
      }
      const results = yield* resultsOf(yield* makeClient, cloud.id)

      assert.deepStrictEqual(TestApp.entriesOf(results), [
        { text: "effect", count: 2 },
        { text: "arrows", count: 1 },
        { text: "cats", count: 1 },
        { text: "zio", count: 1 }
      ])
    }))

  it.effect("closing a Poll that isn't active changes nothing", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])

      const closed = yield* facilitator.closePoll({
        params: { pollId: poll.id }
      })

      assert.deepStrictEqual(closed, poll)
      assert.deepStrictEqual(yield* TestApp.pollStatuses(facilitator), [
        "draft"
      ])
    }))

  it.effect("a Poll order that repeats a Poll is refused", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const first = yield* TestApp.addPoll(facilitator, "First", ["A", "B"])
      const add = (question: string) =>
        facilitator.addMultipleChoicePoll({
          params: { presentationId: first.presentationId },
          payload: { question, options: ["A", "B"] }
        })
      const second = yield* add("Second")
      const third = yield* add("Third")

      const repeated = yield* Effect.flip(
        facilitator.reorderPolls({
          params: { presentationId: first.presentationId },
          payload: { pollIds: [third.id, second.id, first.id, first.id] }
        })
      )

      assert.strictEqual(repeated._tag, "InvalidPoll")
      assert.deepStrictEqual(TestApp.reasonOf(repeated), {
        _tag: "PollOrderMismatch"
      })
    }))

  it.effect("a deck lists every Presentation with its Polls", () =>
    Effect.gen(function*() {
      const { makeDeckClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      yield* TestApp.addPoll(facilitator, "Tabs or spaces?", ["Tabs", "Spaces"])
      const created = yield* facilitator.createPresenterToken()
      const { deck } = yield* makeDeckClient(created.secret)

      const listed = yield* deck.listPresentations()

      assert.deepStrictEqual(listed, yield* facilitator.listPresentations())
      assert.strictEqual(listed[0]?.polls.length, 1)
    }))

  it.effect("deleting a Poll leaves other Polls' options and hidden entries alone", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const deleted = yield* addWordCloud(facilitator, "Deleted?")
      const kept = yield* addWordCloud(facilitator, "Kept?")
      const choice = yield* TestApp.addPoll(facilitator, "Kept too?", [
        "A",
        "B"
      ])
      for (const poll of [deleted, kept]) {
        yield* facilitator.hideEntry({
          params: { pollId: poll.id },
          payload: { text: "rude" }
        })
      }
      yield* facilitator.activatePoll({ params: { pollId: kept.id } })
      yield* ada.participant.respond({
        params: { pollId: kept.id },
        payload: { text: "rude" }
      })

      yield* facilitator.deletePoll({ params: { pollId: deleted.id } })

      assert.deepStrictEqual(
        TestApp.entriesOf(yield* resultsOf(ada, kept.id)),
        []
      )
      assert.deepStrictEqual(
        (yield* resultsOf(ada, choice.id)).options.map((o) => o.id),
        choice.options.map((o) => o.id)
      )
    }))

  it.effect("ids are never reused: a new Presentation, Poll or option never takes a deleted one's id", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const first = yield* TestApp.addPoll(facilitator, "First?", ["A", "B"])
      yield* facilitator.deletePresentation({
        params: { presentationId: first.presentationId }
      })

      const second = yield* TestApp.addPoll(facilitator, "Second?", ["A", "B"])

      assert.notStrictEqual(second.presentationId, first.presentationId)
      assert.notStrictEqual(second.id, first.id)
      for (const option of second.options) {
        assert.notInclude(first.options.map((o) => o.id), option.id)
      }
    }))

  it.effect("a new Poll's results start at revision 0", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const poll = yield* TestApp.addPoll(facilitator, "Fresh?", ["A", "B"])

      const results = yield* resultsOf(yield* makeClient, poll.id)

      assert.strictEqual(results.revision, 0)
    }))
})
