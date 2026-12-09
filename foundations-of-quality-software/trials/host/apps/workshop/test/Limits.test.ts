import { SqliteClient } from "@effect/sql-sqlite-node"
import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Layer, Redacted } from "effect"
import { WorkshopConfig } from "../src/server/WorkshopConfig.ts"
import * as WorkshopRoom from "../src/server/WorkshopRoom.ts"
import * as TestApp from "./TestApp.ts"

describe("Limits", () => {
  it.effect("a Presentation title is 1 to 100 characters once trimmed", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()

      const longest = yield* facilitator.createPresentation({
        payload: { title: ` ${"t".repeat(100)} ` }
      })
      const tooLong = yield* Effect.flip(
        facilitator.createPresentation({ payload: { title: "t".repeat(101) } })
      )
      const renamedTooLong = yield* Effect.flip(
        facilitator.renamePresentation({
          params: { presentationId: longest.id },
          payload: { title: "t".repeat(101) }
        })
      )

      assert.strictEqual(longest.title, "t".repeat(100))
      assert.strictEqual(tooLong._tag, "InvalidPresentation")
      assert.strictEqual(renamedTooLong._tag, "InvalidPresentation")
    }))

  it.effect("a question is 1 to 200 characters and an option label 1 to 60, once trimmed", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const presentation = yield* facilitator.createPresentation({
        payload: { title: "Talk" }
      })
      const addChoice = (question: string, options: ReadonlyArray<string>) =>
        facilitator.addMultipleChoicePoll({
          params: { presentationId: presentation.id },
          payload: { question, options }
        })
      const addCloud = (question: string) =>
        facilitator.addWordCloudPoll({
          params: { presentationId: presentation.id },
          payload: { question }
        })

      const longest = yield* addChoice(` ${"q".repeat(200)} `, [
        ` ${"o".repeat(60)} `,
        "No"
      ])
      const longestCloud = yield* addCloud("q".repeat(200))
      const questionTooLong = yield* Effect.flip(
        addChoice("q".repeat(201), ["Yes", "No"])
      )
      const cloudQuestionTooLong = yield* Effect.flip(addCloud("q".repeat(201)))
      const labelTooLong = yield* Effect.flip(
        addChoice("Pick one", ["o".repeat(61), "No"])
      )

      assert.strictEqual(longest.question, "q".repeat(200))
      assert.strictEqual(longest.options[0]?.label, "o".repeat(60))
      assert.strictEqual(longestCloud.question, "q".repeat(200))
      for (const error of [questionTooLong, cloudQuestionTooLong]) {
        assert.strictEqual(error._tag, "InvalidPoll")
        assert.deepStrictEqual(TestApp.reasonOf(error), {
          _tag: "QuestionLength",
          max: 200
        })
      }
      assert.strictEqual(labelTooLong._tag, "InvalidPoll")
      assert.deepStrictEqual(TestApp.reasonOf(labelTooLong), {
        _tag: "OptionLabelLength",
        max: 60
      })
    }))

  it.effect("a Join Code is 1 to 64 characters with no whitespace, and joining ignores spaces around it", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const change = (joinCode: string) =>
        facilitator.changeJoinCode({ payload: { joinCode } })
      const ada = yield* makeClient

      const tooLong = yield* Effect.flip(change("j".repeat(65)))
      const tab = yield* Effect.flip(change("tab\tinside"))
      yield* change("j".repeat(64))
      yield* ada.participant.join({ payload: { joinCode: "j".repeat(64) } })
      yield* change(" x ")
      yield* ada.participant.join({ payload: { joinCode: " x " } })
      const { joinCode } = yield* facilitator.getPresenter({
        params: {
          presentationId: (yield* facilitator.createPresentation({
            payload: { title: "Talk" }
          })).id
        }
      })
      const snapshot = yield* ada.participant.getSnapshot()

      assert.strictEqual(tooLong._tag, "InvalidJoinCode")
      assert.strictEqual(tab._tag, "InvalidJoinCode")
      assert.strictEqual(joinCode, "x")
      assert.isNull(snapshot.activePoll)
    }))

  it.effect("a Multiple Choice Poll takes an option id, not text", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })

      const error = yield* Effect.flip(
        ada.participant.respond({
          params: { pollId: poll.id },
          payload: { text: "Tabs" }
        })
      )

      assert.strictEqual(error._tag, "InvalidResponse")
      assert.deepStrictEqual(TestApp.reasonOf(error), {
        _tag: "WrongResponseKind",
        pollKind: "multipleChoice"
      })
    }))

  it.effect("every run of whitespace in an entry becomes one space", () =>
    Effect.gen(function*() {
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const presentation = yield* facilitator.createPresentation({
        payload: { title: "Talk" }
      })
      const cloud = yield* facilitator.addWordCloudPoll({
        params: { presentationId: presentation.id },
        payload: { question: "Three words?" }
      })
      yield* facilitator.activatePoll({ params: { pollId: cloud.id } })

      const snapshot = yield* ada.participant.respond({
        params: { pollId: cloud.id },
        payload: { text: " Fast  Safe \t\n Composable " }
      })

      assert.strictEqual(snapshot.response?.text, "fast safe composable")
    }))

  it.effect("the Join Code a Facilitator set survives a restart: the configured one only seeds an empty database", () =>
    Effect.gen(function*() {
      const sql = yield* Layer.build(SqliteClient.layer({ filename: ":memory:" }))
      const start = (joinCode: string) =>
        Layer.build(
          WorkshopRoom.WorkshopRoomLayer.pipe(
            Layer.provide(
              Layer.succeed(
                WorkshopConfig,
                WorkshopConfig.of({
                  joinCode: Redacted.make(joinCode),
                  participantCookieKey: Redacted.make("key")
                })
              )
            )
          )
        ).pipe(
          Effect.provide(sql),
          Effect.map(Context.get(WorkshopRoom.WorkshopRoom))
        )

      const first = yield* start("configured-first")
      const firstCode = yield* first.getJoinCode
      const firstVersion = yield* first.verifyJoinCode("configured-first")
      yield* first.changeJoinCode("chosen-later")
      const second = yield* start("configured-second")

      assert.strictEqual(firstCode, "configured-first")
      assert.strictEqual(firstVersion, 1)
      assert.strictEqual(yield* second.getJoinCode, "chosen-later")
      assert.strictEqual(yield* second.verifyJoinCode("chosen-later"), 2)
    }).pipe(Effect.scoped))
})
