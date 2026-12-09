import { assert, describe, it } from "@effect/vitest"
import { createHash } from "node:crypto"
import { Effect, Option, type Tracer } from "effect"
import { Attr } from "../src/server/Telemetry.ts"
import * as TestAccess from "./TestAccess.ts"
import * as TestApp from "./TestApp.ts"

const named = (spans: ReadonlyArray<Tracer.NativeSpan>, name: string) =>
  spans.filter((span) => span.name === name)

const only = (spans: ReadonlyArray<Tracer.NativeSpan>, name: string) => {
  const found = named(spans, name)
  assert.strictEqual(found.length, 1, name)
  return found[0]!
}

const attr = (span: Tracer.NativeSpan, key: string) => span.attributes.get(key)

const facilitatorIdOf = (email: string) =>
  createHash("sha256").update(email).digest("hex").slice(0, 12)

/** Runs every operation once, as one Workshop would. */
const session = Effect.gen(function*() {
  const spans: Array<Tracer.NativeSpan> = []
  const app = yield* TestApp.makeAppWith({ spans })
  const facilitatorClient = yield* app.makeFacilitatorClient(
    " Facilitator@Example.COM "
  )
  const { facilitator } = facilitatorClient
  const ada = yield* TestApp.makeParticipant(app.makeClient)
  yield* ada.participant.join({ payload: { joinCode: TestApp.TEST_JOIN_CODE } })
  const grace = yield* TestApp.makeParticipant(app.makeClient)

  const presentation = yield* facilitator.createPresentation({
    payload: { title: "Effect Days" }
  })
  yield* facilitator.renamePresentation({
    params: { presentationId: presentation.id },
    payload: { title: "Effect Days 2026" }
  })
  const poll = yield* facilitator.addMultipleChoicePoll({
    params: { presentationId: presentation.id },
    payload: { question: "Tabs or spaces?", options: ["Tabs", "Spaces"] }
  })
  const cloud = yield* facilitator.addWordCloudPoll({
    params: { presentationId: presentation.id },
    payload: { question: "One word?" }
  })
  yield* facilitator.reorderPolls({
    params: { presentationId: presentation.id },
    payload: { pollIds: [cloud.id, poll.id] }
  })
  yield* facilitator.editPoll({
    params: { pollId: poll.id },
    payload: { question: "Tabs or spaces?!", options: ["Tabs", "Spaces"] }
  })
  const streams = [
    yield* TestApp.follow(ada.live.participant()),
    yield* TestApp.follow(grace.live.participant()),
    yield* TestApp.follow(ada.live.poll({ params: { pollId: poll.id } })),
    yield* TestApp.follow(
      facilitatorClient.live.presentation({
        params: { presentationId: presentation.id }
      })
    )
  ]
  yield* facilitator.activatePoll({ params: { pollId: poll.id } })
  yield* ada.participant.respond({
    params: { pollId: poll.id },
    payload: { optionId: poll.options[0]!.id }
  })
  yield* facilitator.setHiddenResults({
    params: { pollId: poll.id },
    payload: { hiddenResults: true }
  })
  yield* facilitator.revealResults({ params: { pollId: poll.id } })
  yield* facilitator.closePoll({ params: { pollId: poll.id } })
  yield* facilitator.activatePoll({ params: { pollId: cloud.id } })
  yield* ada.participant.respond({
    params: { pollId: cloud.id },
    payload: { text: "  Effect " }
  })
  yield* facilitator.hideEntry({
    params: { pollId: cloud.id },
    payload: { text: "rude" }
  })
  yield* ada.results.getResults({ params: { pollId: cloud.id } })
  yield* facilitator.getPresenter({
    params: { presentationId: presentation.id }
  })
  yield* ada.participant.getSnapshot()
  yield* TestApp.settle
  for (const stream of streams) {
    yield* stream.close
  }
  const [adaListed] = yield* facilitator.listParticipants()
  yield* facilitator.removeParticipant({
    params: { participantId: adaListed!.id }
  })
  yield* facilitator.clearResponses({ params: { pollId: cloud.id } })
  const created = yield* facilitator.createPresenterToken()
  yield* facilitator.listPresenterTokens()
  const { deck } = yield* app.makeDeckClient(created.secret)
  yield* deck.closePoll({ params: { pollId: cloud.id } })
  yield* facilitator.revokePresenterToken({
    params: { presenterTokenId: created.presenterToken.id }
  })
  yield* facilitator.deletePoll({ params: { pollId: poll.id } })
  yield* facilitator.listPresentations()
  yield* facilitator.changeJoinCode({ payload: { joinCode: "second-code" } })
  yield* facilitator.deletePresentation({
    params: { presentationId: presentation.id }
  })

  return { spans, poll, cloud, presentation, created, adaListed: adaListed! }
})

describe("Spans", () => {
  it.effect("every operation has its own span", () =>
    Effect.gen(function*() {
      const { spans } = yield* session

      const names = new Set(spans.map((span) => span.name))
      for (
        const name of [
          "WorkshopRoom.verifyJoinCode",
          "WorkshopRoom.changeJoinCode",
          "WorkshopRoom.listPresentations",
          "WorkshopRoom.createPresentation",
          "WorkshopRoom.renamePresentation",
          "WorkshopRoom.deletePresentation",
          "WorkshopRoom.addMultipleChoicePoll",
          "WorkshopRoom.addWordCloudPoll",
          "WorkshopRoom.reorderPolls",
          "WorkshopRoom.editPoll",
          "WorkshopRoom.deletePoll",
          "WorkshopRoom.activatePoll",
          "WorkshopRoom.closePoll",
          "WorkshopRoom.clearResponses",
          "WorkshopRoom.hideEntry",
          "WorkshopRoom.setHiddenResults",
          "WorkshopRoom.revealResults",
          "WorkshopRoom.getResults",
          "WorkshopRoom.getParticipantSnapshot",
          "WorkshopRoom.getParticipantSnapshots",
          "WorkshopRoom.respond",
          "WorkshopRoom.removeParticipant",
          "WorkshopRoom.getPresenterSnapshot",
          "WorkshopRoom.listParticipants",
          "ParticipantIdentity.join",
          "PresenterTokens.create",
          "PresenterTokens.list",
          "PresenterTokens.revoke",
          "PresenterTokens.verify",
          "LiveUpdates.subscribe",
          "LiveUpdates.flush",
          "Auth.participant",
          "Auth.facilitator",
          "Auth.presenterToken"
        ]
      ) {
        assert.isTrue(names.has(name), name)
      }
    }))

  it.effect("Room spans name the Presentation, Poll, transition and Join Code version they touched", () =>
    Effect.gen(function*() {
      const { spans, poll, cloud, presentation, adaListed } = yield* session

      const create = only(spans, "WorkshopRoom.createPresentation")
      assert.strictEqual(attr(create, Attr.presentationId), presentation.id)

      const results = named(spans, "WorkshopRoom.getResults").filter((span) =>
        attr(span, Attr.pollId) === cloud.id
      )
      assert.isAbove(results.length, 0)
      for (const span of results) {
        assert.deepStrictEqual(
          [
            Attr.pollId,
            Attr.presentationId,
            Attr.pollKind,
            Attr.pollStatus
          ].map((key) => attr(span, key)),
          [cloud.id, presentation.id, "wordCloud", "active"]
        )
      }

      const [activate] = named(spans, "WorkshopRoom.activatePoll")
      assert.deepStrictEqual(
        [Attr.pollStatusFrom, Attr.pollStatusTo, Attr.pollStatus].map((key) =>
          attr(activate!, key)
        ),
        ["draft", "active", "active"]
      )
      const [close] = named(spans, "WorkshopRoom.closePoll")
      assert.deepStrictEqual(
        [Attr.pollStatusFrom, Attr.pollStatusTo, Attr.pollStatus].map((key) =>
          attr(close!, key)
        ),
        ["active", "closed", "closed"]
      )

      const change = only(spans, "WorkshopRoom.changeJoinCode")
      assert.strictEqual(attr(change, Attr.joinCodeVersion), 2)

      const [optionResponse, entryResponse] = named(
        spans,
        "WorkshopRoom.respond"
      )
      assert.strictEqual(attr(optionResponse!, Attr.responseKind), "option")
      assert.isUndefined(attr(optionResponse!, Attr.entryLength))
      assert.strictEqual(attr(optionResponse!, Attr.joinCodeVersion), 1)
      assert.strictEqual(attr(entryResponse!, Attr.responseKind), "entry")
      assert.strictEqual(attr(entryResponse!, Attr.entryLength), 9)

      const remove = only(spans, "WorkshopRoom.removeParticipant")
      assert.strictEqual(attr(remove, Attr.participantId), adaListed.id)
      assert.strictEqual(
        attr(remove, "workshop.participant.removed_responses"),
        2
      )

      const snapshots = named(spans, "WorkshopRoom.getParticipantSnapshots")
      assert.includeMembers(
        snapshots.map((span) => attr(span, "workshop.participants")),
        [2]
      )
      assert.isDefined(poll)
    }))

  it.effect("the Facilitator, Presenter Token and Participant gates name who passed", () =>
    Effect.gen(function*() {
      const { spans, created, cloud } = yield* session

      const [activate] = named(spans, "WorkshopRoom.activatePoll")
      assert.strictEqual(attr(activate!, Attr.actor), "facilitator")
      assert.strictEqual(
        attr(activate!, Attr.facilitatorId),
        facilitatorIdOf("facilitator@example.com")
      )

      const deckClose = named(spans, "WorkshopRoom.closePoll").find((span) =>
        attr(span, Attr.actor) === "deck"
      )!
      assert.strictEqual(
        attr(deckClose, Attr.presenterTokenId),
        created.presenterToken.id
      )
      assert.strictEqual(attr(deckClose, Attr.pollId), undefined)
      assert.isDefined(cloud)

      const tokenId = created.presenterToken.id
      assert.strictEqual(
        attr(only(spans, "PresenterTokens.create"), Attr.presenterTokenId),
        tokenId
      )
      assert.strictEqual(
        attr(only(spans, "PresenterTokens.revoke"), Attr.presenterTokenId),
        tokenId
      )
      assert.strictEqual(
        attr(only(spans, "PresenterTokens.verify"), Attr.presenterTokenId),
        tokenId
      )

      const [firstJoin, secondJoin] = named(spans, "ParticipantIdentity.join")
      assert.strictEqual(attr(firstJoin!, Attr.joinReturning), false)
      assert.strictEqual(attr(secondJoin!, Attr.joinReturning), true)
      assert.strictEqual(attr(firstJoin!, Attr.joinCodeVersion), 1)
      assert.strictEqual(
        attr(firstJoin!, Attr.participantId),
        attr(secondJoin!, Attr.participantId)
      )
      assert.isString(attr(firstJoin!, Attr.participantId))

      for (const gate of ["participant", "facilitator", "presenterToken"]) {
        const passed = named(spans, `Auth.${gate}`)
        assert.isAbove(passed.length, 0)
        for (const span of passed) {
          assert.strictEqual(attr(span, Attr.authGate), gate)
          assert.strictEqual(attr(span, Attr.authResult), "ok")
        }
      }
    }))

  it.effect("each live stream's subscribe span names its role and subject", () =>
    Effect.gen(function*() {
      const { spans, poll, presentation } = yield* session

      const subscribes = named(spans, "LiveUpdates.subscribe").map((span) => ({
        role: attr(span, Attr.liveRole),
        participant: typeof attr(span, Attr.participantId),
        poll: attr(span, Attr.pollId),
        presentation: attr(span, Attr.presentationId)
      }))
      assert.deepStrictEqual(subscribes, [
        {
          role: "participant",
          participant: "string",
          poll: undefined,
          presentation: undefined
        },
        {
          role: "participant",
          participant: "string",
          poll: undefined,
          presentation: undefined
        },
        {
          role: "poll",
          participant: "undefined",
          poll: poll.id,
          presentation: undefined
        },
        {
          role: "presentation",
          participant: "undefined",
          poll: undefined,
          presentation: presentation.id
        }
      ])
    }))

  it.effect("a flush is detached from the requests in its batch: it carries none of their attributes", () =>
    Effect.gen(function*() {
      const { spans } = yield* session

      const flushes = named(spans, "LiveUpdates.flush")
      assert.isAbove(flushes.length, 0)
      for (const flush of flushes) {
        assert.isUndefined(attr(flush, Attr.actor))
        assert.isUndefined(attr(flush, Attr.facilitatorId))
        assert.isUndefined(attr(flush, Attr.participantId))
        assert.isTrue(Option.isNone(flush.parent))
        for (const link of flush.links) {
          assert.deepStrictEqual(link.attributes, {})
        }
      }
    }))

  it.effect("a refusing gate records that it rejected the request and why", () =>
    Effect.gen(function*() {
      const spans: Array<Tracer.NativeSpan> = []
      const { fetchRaw } = yield* TestApp.makeAppWith({ spans })

      yield* fetchRaw("/api/participant/snapshot")

      const gate = only(spans, "Auth.participant")
      assert.deepStrictEqual(
        [Attr.authGate, Attr.authResult, Attr.authReason].map((key) =>
          attr(gate, key)
        ),
        ["participant", "rejected", "missing"]
      )
    }))

  it.live("the Facilitator id is a hash of the trimmed, lower-cased email from the Access JWT", () =>
    Effect.gen(function*() {
      const team = yield* TestAccess.makeTeam
      const spans: Array<Tracer.NativeSpan> = []
      const { makeAccessClient } = yield* TestApp.makeAppWith({
        spans,
        identity: team.identity
      })
      const token = yield* team.signToken({ email: " Ada@Example.COM " })

      yield* (yield* makeAccessClient(token)).facilitator.listPresentations()

      const list = only(spans, "WorkshopRoom.listPresentations")
      assert.strictEqual(
        attr(list, Attr.facilitatorId),
        facilitatorIdOf("ada@example.com")
      )
    }))
})
