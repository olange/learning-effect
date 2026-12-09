import { assert, describe, it } from "@effect/vitest"
import { STAND_IN_FACILITATOR_HEADER } from "@workshop/domain"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import * as TestApp from "./TestApp.ts"

interface Answer {
  readonly status: number
  readonly body: any
}

/** Plain HTTP, the way any client would call the API. */
const makeHttp = Effect.gen(function*() {
  const { fetchRaw } = yield* TestApp.makeApp
  let cookie: string | undefined

  const send = (
    method: string,
    path: string,
    options: {
      readonly body?: unknown
      readonly as?: "facilitator" | "participant" | "anyone"
      readonly authorization?: string
    } = {}
  ) =>
    Effect.gen(function*() {
      const headers: Record<string, string> = {}
      if (options.body !== undefined) {
        headers["content-type"] = "application/json"
      }
      const as = options.as ?? "facilitator"
      if (as === "facilitator") {
        headers[STAND_IN_FACILITATOR_HEADER] = TestApp.FACILITATOR_EMAIL
      }
      if (as === "participant" && cookie !== undefined) {
        headers["cookie"] = cookie
      }
      if (options.authorization !== undefined) {
        headers["authorization"] = options.authorization
      }
      const response = yield* fetchRaw(path, {
        method,
        headers,
        ...(options.body === undefined
          ? {}
          : { body: JSON.stringify(options.body) })
      })
      const [setCookie] = response.headers.getSetCookie()
      if (setCookie !== undefined) {
        cookie = setCookie.split(";")[0]
      }
      const text = yield* Effect.promise(() => response.text())
      return {
        status: response.status,
        body: text.length === 0 ? undefined : JSON.parse(text)
      } satisfies Answer
    })

  return { send, fetchRaw }
})

const isError = (answer: Answer, status: number, tag: string) => {
  assert.strictEqual(answer.status, status, `${tag}: ${JSON.stringify(answer.body)}`)
  assert.strictEqual(answer.body?._tag, tag)
}

const hasMessage = (answer: Answer) =>
  assert.isString(answer.body?.message, JSON.stringify(answer.body))

describe("HTTP API", () => {
  it.effect("Facilitator endpoints for Presentations and the Join Code", () =>
    Effect.gen(function*() {
      const { send } = yield* makeHttp
      const api = "/api/facilitator"

      const created = yield* send("POST", `${api}/presentations`, {
        body: { title: "Talk" }
      })
      const id = created.body.id
      const listed = yield* send("GET", `${api}/presentations`)
      const renamed = yield* send("PATCH", `${api}/presentations/${id}`, {
        body: { title: "Keynote" }
      })
      const renameMissing = yield* send("PATCH", `${api}/presentations/999`, {
        body: { title: "Keynote" }
      })
      const presenter = yield* send("GET", `${api}/presentations/${id}/presenter`)
      const presenterMissing = yield* send(
        "GET",
        `${api}/presentations/999/presenter`
      )
      const joinCode = yield* send("PUT", `${api}/join-code`, {
        body: { joinCode: "new-code" }
      })
      const badJoinCode = yield* send("PUT", `${api}/join-code`, {
        body: { joinCode: "two words" }
      })
      const badTitle = yield* send("POST", `${api}/presentations`, {
        body: { title: " " }
      })
      const deleted = yield* send("DELETE", `${api}/presentations/${id}`)
      const deleteMissing = yield* send("DELETE", `${api}/presentations/${id}`)

      assert.deepStrictEqual(created, {
        status: 200,
        body: { id, title: "Talk", polls: [] }
      })
      assert.deepStrictEqual(listed, {
        status: 200,
        body: [{ id, title: "Talk", polls: [] }]
      })
      assert.deepStrictEqual(renamed, {
        status: 200,
        body: { id, title: "Keynote", polls: [] }
      })
      isError(renameMissing, 404, "PresentationNotFound")
      hasMessage(renameMissing)
      assert.deepStrictEqual(presenter, {
        status: 200,
        body: {
          presentationId: id,
          joinCode: TestApp.TEST_JOIN_CODE,
          activePoll: null,
          revision: 0
        }
      })
      isError(presenterMissing, 404, "PresentationNotFound")
      assert.deepStrictEqual(joinCode, { status: 204, body: undefined })
      isError(badJoinCode, 400, "InvalidJoinCode")
      hasMessage(badJoinCode)
      isError(badTitle, 400, "InvalidPresentation")
      hasMessage(badTitle)
      assert.deepStrictEqual(deleted, { status: 204, body: undefined })
      isError(deleteMissing, 404, "PresentationNotFound")
    }))

  it.effect("Facilitator endpoints for Polls", () =>
    Effect.gen(function*() {
      const { send } = yield* makeHttp
      const api = "/api/facilitator"
      const presentation = (yield* send("POST", `${api}/presentations`, {
        body: { title: "Talk" }
      })).body

      const choice = yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/polls`,
        { body: { question: "Tabs?", options: ["Tabs", "Spaces"] } }
      )
      const poll = choice.body
      const cloud = yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/word-cloud-polls`,
        { body: { question: "One word?" } }
      )
      const choiceMissing = yield* send("POST", `${api}/presentations/999/polls`, {
        body: { question: "Tabs?", options: ["Tabs", "Spaces"] }
      })
      const choiceInvalid = yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/polls`,
        { body: { question: "Tabs?", options: ["Tabs"] } }
      )
      const cloudMissing = yield* send(
        "POST",
        `${api}/presentations/999/word-cloud-polls`,
        { body: { question: "One word?" } }
      )
      const cloudInvalid = yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/word-cloud-polls`,
        { body: { question: " " } }
      )
      const reordered = yield* send(
        "PUT",
        `${api}/presentations/${presentation.id}/polls/order`,
        { body: { pollIds: [cloud.body.id, poll.id] } }
      )
      const reorderMismatch = yield* send(
        "PUT",
        `${api}/presentations/${presentation.id}/polls/order`,
        { body: { pollIds: [poll.id] } }
      )
      const reorderMissing = yield* send(
        "PUT",
        `${api}/presentations/999/polls/order`,
        { body: { pollIds: [] } }
      )
      const edited = yield* send("PATCH", `${api}/polls/${poll.id}`, {
        body: { question: "Tabs!", options: ["Tabs", "Spaces"] }
      })
      const editMissing = yield* send("PATCH", `${api}/polls/999`, {
        body: { question: "Tabs!", options: ["Tabs", "Spaces"] }
      })
      const editInvalid = yield* send("PATCH", `${api}/polls/${poll.id}`, {
        body: { question: "Tabs!", options: ["Tabs"] }
      })
      const activated = yield* send("POST", `${api}/polls/${poll.id}/activate`)
      const closed = yield* send("POST", `${api}/polls/${poll.id}/close`)
      const cleared = yield* send("POST", `${api}/polls/${poll.id}/clear-responses`)
      const hidden = yield* send("PUT", `${api}/polls/${poll.id}/hidden-results`, {
        body: { hiddenResults: true }
      })
      const revealed = yield* send("POST", `${api}/polls/${poll.id}/reveal-results`)
      const hiddenEntry = yield* send(
        "POST",
        `${api}/polls/${cloud.body.id}/hidden-entries`,
        { body: { text: "Rude" } }
      )
      const hiddenEntryInvalid = yield* send(
        "POST",
        `${api}/polls/${cloud.body.id}/hidden-entries`,
        { body: { text: " " } }
      )
      const missing = []
      for (
        const [method, path, body] of [
          ["POST", "activate", undefined],
          ["POST", "close", undefined],
          ["POST", "clear-responses", undefined],
          ["PUT", "hidden-results", { hiddenResults: true }],
          ["POST", "reveal-results", undefined],
          ["POST", "hidden-entries", { text: "rude" }]
        ] as const
      ) {
        missing.push(
          yield* send(
            method,
            `${api}/polls/999/${path}`,
            body === undefined ? {} : { body }
          )
        )
      }
      const deleted = yield* send("DELETE", `${api}/polls/${poll.id}`)
      const deleteMissing = yield* send("DELETE", `${api}/polls/${poll.id}`)

      const options = poll.options
      assert.strictEqual(options.length, 2)
      for (const option of options) {
        assert.deepStrictEqual(Object.keys(option).sort(), ["id", "label"])
      }
      assert.deepStrictEqual(choice, {
        status: 200,
        body: {
          id: poll.id,
          presentationId: presentation.id,
          kind: "multipleChoice",
          question: "Tabs?",
          options,
          status: "draft",
          responseCount: 0,
          resultsVisibility: "shown"
        }
      })
      assert.deepStrictEqual(cloud.body, {
        id: cloud.body.id,
        presentationId: presentation.id,
        kind: "wordCloud",
        question: "One word?",
        options: [],
        status: "draft",
        responseCount: 0,
        resultsVisibility: "shown"
      })
      isError(choiceMissing, 404, "PresentationNotFound")
      isError(choiceInvalid, 400, "InvalidPoll")
      assert.deepStrictEqual(choiceInvalid.body.reason, {
        _tag: "OptionCount",
        min: 2,
        max: 10
      })
      isError(cloudMissing, 404, "PresentationNotFound")
      isError(cloudInvalid, 400, "InvalidPoll")
      assert.strictEqual(reordered.status, 200)
      assert.deepStrictEqual(
        reordered.body.polls.map((p: { id: number }) => p.id),
        [cloud.body.id, poll.id]
      )
      isError(reorderMismatch, 400, "InvalidPoll")
      isError(reorderMissing, 404, "PresentationNotFound")
      assert.deepStrictEqual(edited, {
        status: 200,
        body: { ...poll, question: "Tabs!" }
      })
      isError(editMissing, 404, "PollNotFound")
      hasMessage(editMissing)
      isError(editInvalid, 400, "InvalidPoll")
      assert.deepStrictEqual(
        [activated, closed, cleared, hidden, revealed].map((answer) => [
          answer.status,
          answer.body?.status,
          answer.body?.resultsVisibility
        ]),
        [
          [200, "active", "shown"],
          [200, "closed", "shown"],
          [200, "closed", "shown"],
          [200, "closed", "hidden"],
          [200, "closed", "revealed"]
        ]
      )
      assert.deepStrictEqual(hiddenEntry, {
        status: 200,
        body: {
          pollId: cloud.body.id,
          status: "draft",
          kind: "wordCloud",
          question: "One word?",
          hidden: false,
          options: [],
          entries: [],
          total: 0,
          revision: hiddenEntry.body.revision
        }
      })
      isError(hiddenEntryInvalid, 400, "InvalidPoll")
      assert.deepStrictEqual(hiddenEntryInvalid.body.reason, {
        _tag: "EntryLength",
        max: 40
      })
      for (const answer of missing) {
        isError(answer, 404, "PollNotFound")
      }
      assert.deepStrictEqual(deleted, { status: 204, body: undefined })
      isError(deleteMissing, 404, "PollNotFound")
    }))

  it.effect("Participant, results and Participant management endpoints", () =>
    Effect.gen(function*() {
      const { send } = yield* makeHttp
      const api = "/api/facilitator"
      const presentation = (yield* send("POST", `${api}/presentations`, {
        body: { title: "Talk" }
      })).body
      const poll = (yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/polls`,
        { body: { question: "Tabs?", options: ["Tabs", "Spaces"] } }
      )).body
      const cloud = (yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/word-cloud-polls`,
        { body: { question: "One word?" } }
      )).body
      const asParticipant = { as: "participant" } as const

      const unauthorized = yield* send("GET", "/api/participant/snapshot", asParticipant)
      const wrongCode = yield* send("POST", "/api/participant/join", {
        ...asParticipant,
        body: { joinCode: "wrong" }
      })
      const joined = yield* send("POST", "/api/participant/join", {
        ...asParticipant,
        body: { joinCode: TestApp.TEST_JOIN_CODE }
      })
      const waiting = yield* send("GET", "/api/participant/snapshot", asParticipant)
      const notActive = yield* send("PUT", `/api/participant/polls/${poll.id}/response`, {
        ...asParticipant,
        body: { optionId: poll.options[0].id }
      })
      yield* send("POST", `${api}/polls/${poll.id}/activate`)
      const voting = yield* send("GET", "/api/participant/snapshot", asParticipant)
      const answered = yield* send("PUT", `/api/participant/polls/${poll.id}/response`, {
        ...asParticipant,
        body: { optionId: poll.options[1].id }
      })
      const missingPoll = yield* send("PUT", "/api/participant/polls/999/response", {
        ...asParticipant,
        body: { optionId: poll.options[1].id }
      })
      const invalid = yield* send("PUT", `/api/participant/polls/${poll.id}/response`, {
        ...asParticipant,
        body: { text: "Tabs" }
      })
      const results = yield* send("GET", `/api/results/polls/${poll.id}`, { as: "anyone" })
      const resultsMissing = yield* send("GET", "/api/results/polls/999", { as: "anyone" })
      yield* send("POST", `${api}/polls/${cloud.id}/activate`)
      const entry = yield* send("PUT", `/api/participant/polls/${cloud.id}/response`, {
        ...asParticipant,
        body: { text: "Effect" }
      })
      const participants = yield* send("GET", `${api}/participants`)
      const participantId = participants.body[0].id
      const removed = yield* send("DELETE", `${api}/participants/${participantId}`)
      const refused = yield* send("PUT", `/api/participant/polls/${cloud.id}/response`, {
        ...asParticipant,
        body: { text: "Effect" }
      })
      yield* send("PUT", `${api}/join-code`, { body: { joinCode: "new-code" } })
      const signedOut = yield* send("PUT", `/api/participant/polls/${cloud.id}/response`, {
        ...asParticipant,
        body: { text: "Effect" }
      })

      isError(unauthorized, 401, "Unauthorized")
      isError(wrongCode, 400, "InvalidJoinCode")
      hasMessage(wrongCode)
      assert.deepStrictEqual(joined, { status: 204, body: undefined })
      assert.deepStrictEqual(waiting, {
        status: 200,
        body: { activePoll: null, response: null, revision: 0 }
      })
      isError(notActive, 409, "PollNotActive")
      hasMessage(notActive)
      assert.deepStrictEqual(voting.body.activePoll, {
        id: poll.id,
        kind: "multipleChoice",
        question: "Tabs?",
        options: poll.options
      })
      assert.deepStrictEqual(answered, {
        status: 200,
        body: {
          activePoll: voting.body.activePoll,
          response: { pollId: poll.id, optionId: poll.options[1].id, text: null },
          revision: answered.body.revision
        }
      })
      isError(missingPoll, 404, "PollNotFound")
      isError(invalid, 400, "InvalidResponse")
      assert.deepStrictEqual(invalid.body.reason, {
        _tag: "WrongResponseKind",
        pollKind: "multipleChoice"
      })
      assert.deepStrictEqual(results, {
        status: 200,
        body: {
          pollId: poll.id,
          status: "active",
          kind: "multipleChoice",
          question: "Tabs?",
          hidden: false,
          options: [
            { ...poll.options[0], count: 0 },
            { ...poll.options[1], count: 1 }
          ],
          entries: [],
          total: 1,
          revision: results.body.revision
        }
      })
      isError(resultsMissing, 404, "PollNotFound")
      assert.deepStrictEqual(entry.body.response, {
        pollId: cloud.id,
        optionId: null,
        text: "effect"
      })
      assert.deepStrictEqual(participants, {
        status: 200,
        body: [{ id: participantId, responseCount: 2, lastActiveAt: 0 }]
      })
      assert.deepStrictEqual(removed, { status: 204, body: undefined })
      isError(refused, 403, "ParticipantRemoved")
      hasMessage(refused)
      isError(signedOut, 401, "Unauthorized")
    }))

  it.effect("Presenter Token and deck endpoints", () =>
    Effect.gen(function*() {
      const { send } = yield* makeHttp
      const api = "/api/facilitator"
      const presentation = (yield* send("POST", `${api}/presentations`, {
        body: { title: "Talk" }
      })).body
      const poll = (yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/polls`,
        { body: { question: "Tabs?", options: ["Tabs", "Spaces"] } }
      )).body

      const created = yield* send("POST", `${api}/presenter-tokens`)
      const token = created.body.presenterToken
      const listed = yield* send("GET", `${api}/presenter-tokens`)
      const deck = {
        as: "anyone",
        authorization: `Bearer ${created.body.secret}`
      } as const
      const joinInfo = yield* send("GET", "/api/deck/join", deck)
      const presentations = yield* send("GET", "/api/deck/presentations", deck)
      const activated = yield* send("POST", `/api/deck/polls/${poll.id}/activate`, deck)
      const closed = yield* send("POST", `/api/deck/polls/${poll.id}/close`, deck)
      const activateMissing = yield* send("POST", "/api/deck/polls/999/activate", deck)
      const closeMissing = yield* send("POST", "/api/deck/polls/999/close", deck)
      const revoked = yield* send("POST", `${api}/presenter-tokens/${token.id}/revoke`)
      const revokeMissing = yield* send("POST", `${api}/presenter-tokens/999/revoke`)

      assert.deepStrictEqual(created, {
        status: 200,
        body: {
          presenterToken: {
            id: token.id,
            createdAt: 0,
            expiresAt: 24 * 60 * 60 * 1000,
            revokedAt: null
          },
          secret: created.body.secret
        }
      })
      assert.deepStrictEqual(listed, { status: 200, body: [token] })
      assert.deepStrictEqual(joinInfo, {
        status: 200,
        body: { joinCode: TestApp.TEST_JOIN_CODE }
      })
      assert.strictEqual(presentations.status, 200)
      assert.deepStrictEqual(
        presentations.body.map((p: { id: number }) => p.id),
        [presentation.id]
      )
      assert.deepStrictEqual(
        [activated, closed].map((answer) => [answer.status, answer.body.status]),
        [
          [200, "active"],
          [200, "closed"]
        ]
      )
      isError(activateMissing, 404, "PollNotFound")
      isError(closeMissing, 404, "PollNotFound")
      assert.deepStrictEqual(revoked, {
        status: 200,
        body: { ...token, revokedAt: 0 }
      })
      isError(revokeMissing, 404, "PresenterTokenNotFound")
      hasMessage(revokeMissing)
    }))

  it.effect("live streams are Server-Sent Events whose data is a tagged snapshot, kept alive every 25 seconds", () =>
    Effect.gen(function*() {
      const { send, fetchRaw } = yield* makeHttp
      const api = "/api/facilitator"
      const presentation = (yield* send("POST", `${api}/presentations`, {
        body: { title: "Talk" }
      })).body
      const poll = (yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/polls`,
        { body: { question: "Tabs?", options: ["Tabs", "Spaces"] } }
      )).body
      const joined = yield* fetchRaw("/api/participant/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ joinCode: TestApp.TEST_JOIN_CODE })
      })
      const cookie = joined.headers.getSetCookie()[0]!.split(";")[0]!
      const streams = {
        ParticipantSnapshot: fetchRaw("/api/live/participant", {
          headers: { cookie }
        }),
        ResultsSnapshot: fetchRaw(`/api/live/polls/${poll.id}`),
        PresenterSnapshot: fetchRaw(
          `/api/live/presentations/${presentation.id}`,
          { headers: { [STAND_IN_FACILITATOR_HEADER]: TestApp.FACILITATOR_EMAIL } }
        )
      }

      for (const [tag, open] of Object.entries(streams)) {
        const response = yield* open
        assert.strictEqual(response.status, 200)
        assert.include(response.headers.get("content-type"), "text/event-stream")
        const reader = response.body!.getReader()
        const read = Effect.promise(() => reader.read()).pipe(
          Effect.map(({ value }) => new TextDecoder().decode(value))
        )
        const first = yield* read
        const data = first.split("\n").find((line) => line.startsWith("data:"))!
        const message = JSON.parse(data.slice("data:".length))
        assert.strictEqual(message._tag, tag)
        assert.isObject(message.snapshot)

        let keptAlive = false
        const next = reader.read().then(() => {
          keptAlive = true
        })
        yield* TestClock.adjust("24 seconds")
        yield* TestApp.delivered
        const beforeKeepAlive = keptAlive
        yield* TestClock.adjust("1 second")
        yield* Effect.promise(() => next)
        assert.isFalse(beforeKeepAlive, tag)
        assert.isTrue(keptAlive, tag)
        yield* Effect.promise(() => reader.cancel())
      }
    }))

  it.effect("a payload of the wrong shape is a 400 before any rule runs, and a locked Poll is a 409", () =>
    Effect.gen(function*() {
      const { send } = yield* makeHttp
      const api = "/api/facilitator"
      const presentation = (yield* send("POST", `${api}/presentations`, {
        body: { title: "Talk" }
      })).body
      const poll = (yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/polls`,
        { body: { question: "Tabs?", options: ["Tabs", "Spaces"] } }
      )).body
      const cloud = (yield* send(
        "POST",
        `${api}/presentations/${presentation.id}/word-cloud-polls`,
        { body: { question: "One word?" } }
      )).body
      const participant = { as: "participant" } as const
      yield* send("POST", "/api/participant/join", {
        ...participant,
        body: { joinCode: TestApp.TEST_JOIN_CODE }
      })

      const malformed: Array<readonly [string, Answer]> = []
      for (
        const [method, path, body, as] of [
          ["POST", `${api}/presentations`, { title: 5 }, "facilitator"],
          ["PATCH", `${api}/presentations/${presentation.id}`, { title: 5 }, "facilitator"],
          ["PUT", `${api}/join-code`, { joinCode: 5 }, "facilitator"],
          [
            "POST",
            `${api}/presentations/${presentation.id}/word-cloud-polls`,
            { question: 5 },
            "facilitator"
          ],
          [
            "PUT",
            `${api}/presentations/${presentation.id}/polls/order`,
            { pollIds: "all" },
            "facilitator"
          ],
          ["POST", `${api}/polls/${cloud.id}/hidden-entries`, { text: 5 }, "facilitator"],
          ["PUT", `${api}/polls/${poll.id}/hidden-results`, { hiddenResults: "yes" }, "facilitator"],
          ["POST", "/api/participant/join", { joinCode: 5 }, "participant"],
          ["PUT", `/api/participant/polls/${poll.id}/response`, { optionId: "tabs" }, "participant"],
          ["PUT", `/api/participant/polls/${cloud.id}/response`, { text: 5 }, "participant"]
        ] as const
      ) {
        malformed.push([`${method} ${path}`, yield* send(method, path, { body, as })])
      }
      yield* send("POST", `${api}/polls/${poll.id}/activate`)
      yield* send("PUT", `/api/participant/polls/${poll.id}/response`, {
        ...participant,
        body: { optionId: poll.options[0].id }
      })
      const locked = yield* send("PATCH", `${api}/polls/${poll.id}`, {
        body: { question: "Tabs?", options: ["Tabs", "Both"] }
      })

      for (const [request, answer] of malformed) {
        assert.strictEqual(answer.status, 400, request)
        assert.notInclude(
          ["InvalidPresentation", "InvalidPoll", "InvalidJoinCode", "InvalidResponse"],
          answer.body?._tag,
          request
        )
      }
      isError(locked, 409, "PollHasResponses")
      hasMessage(locked)
    }))
})
