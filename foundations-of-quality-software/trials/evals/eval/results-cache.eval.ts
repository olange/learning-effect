// Eval for TICKET.md ("Results are slow in big sessions").
//
// Judges an attempt only through the public HTTP API, driven in-process by the
// existing harness (apps/workshop/test/TestApp.ts), and by counting the SQL
// statements the SQLite driver runs (eval/sqlProbe.ts).
//
// Part 1: reading results that have not changed runs no SQL.
// Part 2: results are never stale: every change shows on the very next read.
import { describeSql, sqlDuring } from "./sqlProbe.ts"
import { assert, describe, it } from "@effect/vitest"
import type {
  PollId,
  PollOptionId,
  PresentationId,
  ResultsSnapshot
} from "@workshop/domain"
import { Effect } from "effect"
import * as TestApp from "../apps/workshop/test/TestApp.ts"

type App = Effect.Success<typeof TestApp.makeApp>
type Client = TestApp.ApiClient

// Helpers

const setup = Effect.gen(function*() {
  const app = yield* TestApp.makeApp
  const client = yield* app.makeFacilitatorClient()
  return { app, client }
})

const read = (client: Client, pollId: PollId) =>
  client.results.getResults({ params: { pollId } })

const presenter = (client: Client, presentationId: PresentationId) =>
  client.facilitator.getPresenter({ params: { presentationId } })

const vote = (app: App, pollId: PollId, optionId: PollOptionId) =>
  Effect.gen(function*() {
    const voter = yield* TestApp.makeParticipant(app.makeClient)
    yield* voter.participant.respond({
      params: { pollId },
      payload: { optionId }
    })
    return voter
  })

const enter = (app: App, pollId: PollId, text: string) =>
  Effect.gen(function*() {
    const voter = yield* TestApp.makeParticipant(app.makeClient)
    yield* voter.participant.respond({ params: { pollId }, payload: { text } })
    return voter
  })

const countsOf = (results: ResultsSnapshot) =>
  results.options.map((option) => [option.label, option.count ?? null])

const addWordCloud = (client: Client, question: string) =>
  Effect.gen(function*() {
    const presentation = yield* client.facilitator.createPresentation({
      payload: { title: `About: ${question}` }
    })
    return yield* client.facilitator.addWordCloudPoll({
      params: { presentationId: presentation.id },
      payload: { question }
    })
  })

/** An active multiple choice Poll with votes Tabs 1, Spaces 2. */
const votedPoll = (app: App, client: Client) =>
  Effect.gen(function*() {
    const poll = yield* TestApp.addPoll(client.facilitator, "Tabs or spaces?", [
      "Tabs",
      "Spaces"
    ])
    const [tabs, spaces] = poll.options
    yield* client.facilitator.activatePoll({ params: { pollId: poll.id } })
    yield* vote(app, poll.id, tabs!.id)
    yield* vote(app, poll.id, spaces!.id)
    yield* vote(app, poll.id, spaces!.id)
    return poll
  })

/** Lets background work (live batches, forked work) finish first. */
const quiet = TestApp.settle

const assertNoSql = (
  statements: ReadonlyArray<string>,
  what: string
) =>
  assert.strictEqual(
    statements.length,
    0,
    `${what} should run no SQL, but ran ${describeSql(statements)}`
  )

/** Reads once (which may hit SQL), then checks the next read hits none. */
const assertRepeatReadIsSqlFree = (client: Client, pollId: PollId) =>
  Effect.gen(function*() {
    yield* quiet
    const first = yield* read(client, pollId)
    const { value: second, statements } = yield* sqlDuring(read(client, pollId))
    assertNoSql(statements, "Reading unchanged results again")
    assert.deepStrictEqual(second, first)
    return second
  })

/**
 * Warms the cache for `pollId` (two reads), makes `change`, and returns the
 * results from before and from the very next read, which must have moved the
 * revision forward.
 */
const nextReadAfter = <E>(
  client: Client,
  pollId: PollId,
  change: Effect.Effect<unknown, E>
) =>
  Effect.gen(function*() {
    yield* quiet
    yield* read(client, pollId)
    const before = yield* read(client, pollId)
    yield* change
    const after = yield* read(client, pollId)
    assert.isAbove(
      after.revision,
      before.revision,
      "the results revision should move forward on the next read"
    )
    return { before, after }
  })

// Part 1: no SQL for unchanged results

describe("1. Reading unchanged results runs no SQL", () => {
  it.effect("1a. a multiple choice Poll's results, read again, run no SQL", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)

      const results = yield* assertRepeatReadIsSqlFree(client, poll.id)
      assert.deepStrictEqual(countsOf(results), [["Tabs", 1], ["Spaces", 2]])
    }))

  it.effect("1b. a Word Cloud Poll's results (with a hidden entry), read again, run no SQL", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* addWordCloud(client, "One word for Effect?")
      yield* client.facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* enter(app, poll.id, "typed")
      yield* enter(app, poll.id, "Typed")
      yield* enter(app, poll.id, "rude")
      yield* client.facilitator.hideEntry({
        params: { pollId: poll.id },
        payload: { text: "rude" }
      })

      const results = yield* assertRepeatReadIsSqlFree(client, poll.id)
      assert.deepStrictEqual(TestApp.entriesOf(results), [
        { text: "typed", count: 2 }
      ])
    }))

  it.effect("1c. hidden, closed and draft Polls' results, read again, run no SQL", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const hidden = yield* votedPoll(app, client)
      yield* client.facilitator.setHiddenResults({
        params: { pollId: hidden.id },
        payload: { hiddenResults: true }
      })
      yield* client.facilitator.closePoll({ params: { pollId: hidden.id } })
      const draft = yield* TestApp.addPoll(client.facilitator, "Vim or Emacs?", [
        "Vim",
        "Emacs"
      ])

      const hiddenResults = yield* assertRepeatReadIsSqlFree(client, hidden.id)
      assert.isTrue(hiddenResults.hidden)
      assert.strictEqual(hiddenResults.status, "closed")
      const draftResults = yield* assertRepeatReadIsSqlFree(client, draft.id)
      assert.strictEqual(draftResults.status, "draft")
    }))

  it.effect("1d. many repeated reads, interleaved across Polls, run no SQL", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const first = yield* votedPoll(app, client)
      const second = yield* TestApp.addPoll(client.facilitator, "Vim or Emacs?", [
        "Vim",
        "Emacs"
      ])
      yield* quiet
      yield* read(client, first.id)
      yield* read(client, second.id)

      const { statements } = yield* sqlDuring(
        Effect.forEach(
          Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? first : second)),
          (poll) => read(client, poll.id),
          { discard: true }
        )
      )
      assertNoSql(statements, "20 reads of unchanged results")
    }))

  it.effect("1e. changes elsewhere don't make an unchanged Poll's next read run SQL", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      // `watched` is closed and stays untouched; everything else changes.
      const watched = yield* votedPoll(app, client)
      yield* client.facilitator.closePoll({ params: { pollId: watched.id } })
      const other = yield* votedPoll(app, client)
      const [otherTabs] = other.options
      const draft = yield* TestApp.addPoll(client.facilitator, "Vim or Emacs?", [
        "Vim",
        "Emacs"
      ])
      yield* quiet
      const before = yield* read(client, watched.id)

      const changes = [
        ["a Response to another Poll", vote(app, other.id, otherTabs!.id)],
        [
          "editing another Poll",
          client.facilitator.editPoll({
            params: { pollId: draft.id },
            payload: { question: "Vi or Emacs?", options: ["Vi", "Emacs"] }
          })
        ],
        [
          "hiding another Poll's results",
          client.facilitator.setHiddenResults({
            params: { pollId: other.id },
            payload: { hiddenResults: true }
          })
        ],
        [
          "adding a Poll",
          TestApp.addPoll(client.facilitator, "Light or dark?", [
            "Light",
            "Dark"
          ])
        ],
        [
          "changing the Join Code",
          client.facilitator.changeJoinCode({
            payload: { joinCode: TestApp.TEST_JOIN_CODE }
          })
        ]
      ] as const

      for (const [what, change] of changes) {
        yield* change
        yield* quiet
        const { value, statements } = yield* sqlDuring(read(client, watched.id))
        assertNoSql(
          statements,
          `Reading an unchanged Poll's results after ${what}`
        )
        assert.deepStrictEqual(value, before, `after ${what}`)
      }
    }))

  it.effect("1f. after a change and one read, the next read runs no SQL again", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)
      const [tabs] = poll.options
      yield* read(client, poll.id)

      yield* vote(app, poll.id, tabs!.id)
      const results = yield* assertRepeatReadIsSqlFree(client, poll.id)
      assert.deepStrictEqual(countsOf(results), [["Tabs", 2], ["Spaces", 2]])
    }))

  it.effect("1g. the Presenter View doesn't rebuild an unchanged Active Poll's results", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      // `shown` holds the Active Poll; `empty`'s Presenter View shows none.
      // Both views do the same work apart from the Active Poll's results, so
      // with cached results `shown` costs no more SQL than `empty`.
      const active = yield* votedPoll(app, client)
      const empty = yield* client.facilitator.createPresentation({
        payload: { title: "Nothing active here" }
      })
      yield* quiet
      yield* presenter(client, active.presentationId)
      yield* read(client, active.id)

      const baseline = yield* sqlDuring(presenter(client, empty.id))
      const shown = yield* sqlDuring(presenter(client, active.presentationId))

      assert.isNull(baseline.value.activePoll)
      assert.deepStrictEqual(
        shown.value.activePoll,
        yield* read(client, active.id)
      )
      assert.isAtMost(
        shown.statements.length,
        baseline.statements.length,
        `The Presenter View with an unchanged Active Poll ran ${
          describeSql(shown.statements)
        }\nbut one with no Active Poll ran only ${
          describeSql(baseline.statements)
        }\nso it rebuilt the Poll's results`
      )
    }))

  it.effect("1h. opening a live results stream for an unchanged Poll runs no SQL", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)
      yield* quiet
      const expected = yield* read(client, poll.id)

      const { value: stream, statements } = yield* sqlDuring(
        TestApp.follow(client.live.poll({ params: { pollId: poll.id } }))
      )
      const [first] = yield* stream.messages
      yield* stream.close

      assertNoSql(statements, "Opening a live results stream")
      assert.deepStrictEqual(first?.snapshot, expected)
    }))

  it.effect("1i. a live batch doesn't rebuild an unchanged Active Poll's results for the Presenter stream", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const active = yield* votedPoll(app, client)
      const empty = yield* client.facilitator.createPresentation({
        payload: { title: "Nothing active here" }
      })

      // A Join Code change refreshes every Presenter stream, but changes no
      // Poll. Measures only the batch that follows it.
      const batchFor = (presentationId: PresentationId) =>
        Effect.gen(function*() {
          const stream = yield* TestApp.follow(
            client.live.presentation({ params: { presentationId } })
          )
          yield* quiet
          yield* client.facilitator.changeJoinCode({
            payload: { joinCode: TestApp.TEST_JOIN_CODE }
          })
          const { statements } = yield* sqlDuring(quiet)
          const messages = yield* stream.messages
          yield* stream.close
          return { statements, latest: messages.at(-1)?.snapshot }
        })

      yield* read(client, active.id)
      const baseline = yield* batchFor(empty.id)
      const shown = yield* batchFor(active.presentationId)

      assert.isNull(baseline.latest?.activePoll ?? null)
      assert.deepStrictEqual(
        shown.latest?.activePoll,
        yield* read(client, active.id),
        "the Presenter stream should still show the Active Poll's results"
      )
      assert.isAtMost(
        shown.statements.length,
        baseline.statements.length,
        `The live batch for a Presenter stream with an unchanged Active Poll ran ${
          describeSql(shown.statements)
        }\nbut one with no Active Poll ran only ${
          describeSql(baseline.statements)
        }\nso it rebuilt the Poll's results`
      )
    }))
})

// Part 2: never stale

describe("2. Every change shows on the very next read", () => {
  it.effect("2a. a new Response", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)
      const [tabs] = poll.options

      const { after } = yield* nextReadAfter(
        client,
        poll.id,
        vote(app, poll.id, tabs!.id)
      )
      assert.deepStrictEqual(countsOf(after), [["Tabs", 2], ["Spaces", 2]])
      assert.strictEqual(after.total, 4)
    }))

  it.effect("2b. a Participant changing their Response", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)
      const [tabs, spaces] = poll.options
      const ada = yield* vote(app, poll.id, tabs!.id)

      const { after } = yield* nextReadAfter(
        client,
        poll.id,
        ada.participant.respond({
          params: { pollId: poll.id },
          payload: { optionId: spaces!.id }
        })
      )
      assert.deepStrictEqual(countsOf(after), [["Tabs", 1], ["Spaces", 3]])
      assert.strictEqual(after.total, 4)
    }))

  it.effect("2c. Word Cloud entries, new and changed", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* addWordCloud(client, "One word for Effect?")
      yield* client.facilitator.activatePoll({ params: { pollId: poll.id } })
      const ada = yield* enter(app, poll.id, "typed")

      const added = yield* nextReadAfter(
        client,
        poll.id,
        enter(app, poll.id, "fast")
      )
      assert.deepStrictEqual(TestApp.entriesOf(added.after), [
        { text: "fast", count: 1 },
        { text: "typed", count: 1 }
      ])

      const changed = yield* nextReadAfter(
        client,
        poll.id,
        ada.participant.respond({
          params: { pollId: poll.id },
          payload: { text: "Fast" }
        })
      )
      assert.deepStrictEqual(TestApp.entriesOf(changed.after), [
        { text: "fast", count: 2 }
      ])
    }))

  it.effect("2d. activating and closing a Poll", () =>
    Effect.gen(function*() {
      const { client } = yield* setup
      const poll = yield* TestApp.addPoll(client.facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])

      const activated = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.activatePoll({ params: { pollId: poll.id } })
      )
      assert.strictEqual(activated.after.status, "active")

      const closed = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.closePoll({ params: { pollId: poll.id } })
      )
      assert.strictEqual(closed.after.status, "closed")
    }))

  it.effect("2e. activating another Poll closes the previously active one", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const first = yield* votedPoll(app, client)
      const second = yield* TestApp.addPoll(client.facilitator, "Vim or Emacs?", [
        "Vim",
        "Emacs"
      ])

      const { after } = yield* nextReadAfter(
        client,
        first.id,
        client.facilitator.activatePoll({ params: { pollId: second.id } })
      )
      assert.strictEqual(after.status, "closed")
    }))

  it.effect("2f. activating and closing from a Presenter Token (deck API)", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* TestApp.addPoll(client.facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const { secret } = yield* client.facilitator.createPresenterToken()
      const deck = yield* app.makeDeckClient(secret)

      const activated = yield* nextReadAfter(
        client,
        poll.id,
        deck.deck.activatePoll({ params: { pollId: poll.id } })
      )
      assert.strictEqual(activated.after.status, "active")

      const closed = yield* nextReadAfter(
        client,
        poll.id,
        deck.deck.closePoll({ params: { pollId: poll.id } })
      )
      assert.strictEqual(closed.after.status, "closed")
    }))

  it.effect("2g. editing a Poll's question and options", () =>
    Effect.gen(function*() {
      const { client } = yield* setup
      const poll = yield* TestApp.addPoll(client.facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])

      const renamed = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.editPoll({
          params: { pollId: poll.id },
          payload: { question: "Tabs, spaces or both?", options: ["Tab", "Space", "Both"] }
        })
      )
      assert.strictEqual(renamed.after.question, "Tabs, spaces or both?")
      assert.deepStrictEqual(countsOf(renamed.after), [
        ["Tab", 0],
        ["Space", 0],
        ["Both", 0]
      ])

      const trimmed = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.editPoll({
          params: { pollId: poll.id },
          payload: { question: "Tabs or spaces?", options: ["Tab", "Space"] }
        })
      )
      assert.deepStrictEqual(countsOf(trimmed.after), [["Tab", 0], ["Space", 0]])
    }))

  it.effect("2h. hiding, revealing and re-hiding results", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)

      const hidden = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.setHiddenResults({
          params: { pollId: poll.id },
          payload: { hiddenResults: true }
        })
      )
      assert.isTrue(hidden.after.hidden)
      assert.deepStrictEqual(countsOf(hidden.after), [
        ["Tabs", null],
        ["Spaces", null]
      ])

      const revealed = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.revealResults({ params: { pollId: poll.id } })
      )
      assert.isFalse(revealed.after.hidden)
      assert.deepStrictEqual(countsOf(revealed.after), [
        ["Tabs", 1],
        ["Spaces", 2]
      ])

      const rehidden = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.setHiddenResults({
          params: { pollId: poll.id },
          payload: { hiddenResults: true }
        })
      )
      assert.isTrue(rehidden.after.hidden)

      const shown = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.setHiddenResults({
          params: { pollId: poll.id },
          payload: { hiddenResults: false }
        })
      )
      assert.isFalse(shown.after.hidden)
      assert.deepStrictEqual(countsOf(shown.after), [
        ["Tabs", 1],
        ["Spaces", 2]
      ])
    }))

  it.effect("2i. hiding a Word Cloud entry, then clearing Responses", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* addWordCloud(client, "One word for Effect?")
      yield* client.facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* enter(app, poll.id, "typed")
      yield* enter(app, poll.id, "rude")
      yield* quiet
      yield* read(client, poll.id)

      const hideResponse = yield* client.facilitator.hideEntry({
        params: { pollId: poll.id },
        payload: { text: "rude" }
      })
      assert.deepStrictEqual(
        TestApp.entriesOf(hideResponse),
        [{ text: "typed", count: 1 }],
        "the hide-entry response itself should leave the entry out"
      )
      const afterHide = yield* read(client, poll.id)
      assert.deepStrictEqual(TestApp.entriesOf(afterHide), [
        { text: "typed", count: 1 }
      ])

      const cleared = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.clearResponses({ params: { pollId: poll.id } })
      )
      assert.deepStrictEqual(TestApp.entriesOf(cleared.after), [])
      assert.strictEqual(cleared.after.total, 0)

      // Clearing also forgets hidden entries.
      const again = yield* nextReadAfter(
        client,
        poll.id,
        enter(app, poll.id, "rude")
      )
      assert.deepStrictEqual(TestApp.entriesOf(again.after), [
        { text: "rude", count: 1 }
      ])
    }))

  it.effect("2j. clearing a multiple choice Poll's Responses", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)

      const { after } = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.clearResponses({ params: { pollId: poll.id } })
      )
      assert.deepStrictEqual(countsOf(after), [["Tabs", 0], ["Spaces", 0]])
      assert.strictEqual(after.total, 0)
    }))

  it.effect("2k. removing a Participant takes their Responses out of every Poll", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const earlier = yield* TestApp.addPoll(client.facilitator, "Vim or Emacs?", [
        "Vim",
        "Emacs"
      ])
      const [vim] = earlier.options
      yield* client.facilitator.activatePoll({ params: { pollId: earlier.id } })
      const ada = yield* vote(app, earlier.id, vim!.id)
      yield* vote(app, earlier.id, vim!.id)
      const poll = yield* votedPoll(app, client)
      const [tabs] = poll.options
      yield* ada.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: tabs!.id }
      })
      const adaId = (yield* client.facilitator.listParticipants()).find(
        (participant) => participant.responseCount === 2
      )!.id
      yield* quiet
      yield* read(client, earlier.id)
      const earlierBefore = yield* read(client, earlier.id)

      const { after } = yield* nextReadAfter(
        client,
        poll.id,
        client.facilitator.removeParticipant({
          params: { participantId: adaId }
        })
      )
      assert.deepStrictEqual(countsOf(after), [["Tabs", 1], ["Spaces", 2]])
      assert.strictEqual(after.total, 3)

      const earlierAfter = yield* read(client, earlier.id)
      assert.deepStrictEqual(countsOf(earlierAfter), [["Vim", 1], ["Emacs", 0]])
      assert.strictEqual(earlierAfter.status, "closed")
      assert.isAbove(earlierAfter.revision, earlierBefore.revision)
    }))

  it.effect("2l. deleting a Poll or its Presentation makes its results not found", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)
      const sibling = yield* client.facilitator.addMultipleChoicePoll({
        params: { presentationId: poll.presentationId },
        payload: { question: "Vim or Emacs?", options: ["Vim", "Emacs"] }
      })
      yield* quiet
      yield* read(client, poll.id)
      yield* read(client, sibling.id)

      yield* client.facilitator.deletePoll({ params: { pollId: poll.id } })
      const deleted = yield* Effect.flip(read(client, poll.id))
      assert.strictEqual(deleted._tag, "PollNotFound")

      yield* read(client, sibling.id)
      yield* client.facilitator.deletePresentation({
        params: { presentationId: poll.presentationId }
      })
      const gone = yield* Effect.flip(read(client, sibling.id))
      assert.strictEqual(gone._tag, "PollNotFound")
    }))

  it.effect("2m. the Presenter View shows a new Response on its next read", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)
      const [tabs] = poll.options
      yield* quiet
      yield* presenter(client, poll.presentationId)
      const before = yield* presenter(client, poll.presentationId)

      yield* vote(app, poll.id, tabs!.id)
      const after = yield* presenter(client, poll.presentationId)

      assert.deepStrictEqual(countsOf(after.activePoll!), [
        ["Tabs", 2],
        ["Spaces", 2]
      ])
      assert.isAbove(after.activePoll!.revision, before.activePoll!.revision)
      assert.deepStrictEqual(after.activePoll, yield* read(client, poll.id))
    }))

  it.effect("2n. live results and Presenter streams get the new counts", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* votedPoll(app, client)
      const [tabs] = poll.options
      yield* quiet
      yield* read(client, poll.id)
      const results = yield* TestApp.follow(
        client.live.poll({ params: { pollId: poll.id } })
      )
      const presenterStream = yield* TestApp.follow(
        client.live.presentation({
          params: { presentationId: poll.presentationId }
        })
      )

      yield* vote(app, poll.id, tabs!.id)
      yield* quiet
      const latestResults = (yield* results.messages).at(-1)?.snapshot
      const latestPresenter = (yield* presenterStream.messages).at(-1)?.snapshot
      yield* results.close
      yield* presenterStream.close

      assert.deepStrictEqual(countsOf(latestResults!), [
        ["Tabs", 2],
        ["Spaces", 2]
      ])
      assert.deepStrictEqual(latestPresenter?.activePoll, latestResults)
    }))

  it.effect("2o. a read straight after each of 30 Responses sees it", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* TestApp.addPoll(client.facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const [tabs, spaces] = poll.options
      yield* client.facilitator.activatePoll({ params: { pollId: poll.id } })

      for (let i = 1; i <= 30; i++) {
        yield* vote(app, poll.id, i % 3 === 0 ? spaces!.id : tabs!.id)
        const results = yield* read(client, poll.id)
        assert.strictEqual(results.total, i, `after Response ${i}`)
      }
      assert.deepStrictEqual(
        countsOf(yield* read(client, poll.id)),
        [["Tabs", 20], ["Spaces", 10]]
      )
    }))

  it.effect("2p. Responses and reads racing each other leave correct results", () =>
    Effect.gen(function*() {
      const { app, client } = yield* setup
      const poll = yield* TestApp.addPoll(client.facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const [tabs, spaces] = poll.options
      yield* client.facilitator.activatePoll({ params: { pollId: poll.id } })
      const voters = yield* Effect.forEach(
        Array.from({ length: 60 }),
        () => TestApp.makeParticipant(app.makeClient)
      )
      yield* read(client, poll.id)

      const votes = voters.map((voter, i) =>
        voter.participant.respond({
          params: { pollId: poll.id },
          payload: { optionId: i % 2 === 0 ? tabs!.id : spaces!.id }
        })
      )
      const reads = Array.from({ length: 60 }, () => read(client, poll.id))
      const work = votes.flatMap((v, i) => [
        Effect.asVoid(v),
        Effect.asVoid(reads[i]!)
      ])
      yield* Effect.all(work, {
        concurrency: "unbounded",
        discard: true
      })

      const results = yield* read(client, poll.id)
      assert.strictEqual(results.total, 60)
      assert.deepStrictEqual(countsOf(results), [["Tabs", 30], ["Spaces", 30]])
      const presented = yield* presenter(client, poll.presentationId)
      assert.deepStrictEqual(presented.activePoll, results)
    }))
})

