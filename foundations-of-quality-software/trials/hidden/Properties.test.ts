import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Effect, Schema } from "effect"
import { normaliseEntry } from "../src/server/WorkshopRoomValidation.ts"
import * as TestApp from "./TestApp.ts"

// Rules for every input, not just the examples.

const Piece = Schema.Literals(["Effect", "effect", "TS", "a", " ", "  ", "\t", "\n", "é", "x".repeat(12)])
const entries = Arbitrary.schema(Schema.Array(Piece))

const Who = Schema.Literals([0, 1, 2, 3])
const Which = Schema.Literals([0, 1])
const Op = Schema.Union([
  Schema.TaggedStruct("Activate", { poll: Which }),
  Schema.TaggedStruct("Close", { poll: Which }),
  Schema.TaggedStruct("Vote", { who: Who, poll: Which, option: Schema.Literals([0, 1, 2]) }),
  Schema.TaggedStruct("Remove", { who: Who }),
  Schema.TaggedStruct("Clear", { poll: Which }),
  Schema.TaggedStruct("Hide", { poll: Which, on: Schema.Boolean }),
  Schema.TaggedStruct("Reveal", { poll: Which }),
  Schema.TaggedStruct("Read", { poll: Which })
])
const sessions = Arbitrary.schema(Schema.Array(Op).check(Schema.isMinLength(12)))

interface Model {
  status: Array<"draft" | "active" | "closed">
  hidden: Array<boolean>
  revealed: Array<boolean>
  removed: Set<number>
  votes: Array<Map<number, number>>
}

describe("Properties", () => {
  it.effect("normalising an entry ignores case and how much whitespace it has", () =>
    Effect.gen(function*() {
      const result = yield* Arbitrary.checkEffect(entries, (pieces) =>
        Effect.gen(function*() {
          const spaced = pieces.join(" ")
          const squeezed = pieces.join(" ").replace(/\s+/g, " ")
          const a = yield* Effect.result(normaliseEntry(spaced))
          const b = yield* Effect.result(normaliseEntry(squeezed.toUpperCase()))
          const again = a._tag === "Success" ? yield* Effect.result(normaliseEntry(a.success)) : a
          const same = a._tag === b._tag && (a._tag === "Failure" || (b._tag === "Success" && a.success === b.success))
          const idempotent = a._tag === "Failure" || (again._tag === "Success" && again.success === a.success)
          const tidy = a._tag === "Failure" || !/\s\s|^\s|\s$/.test(a.success)
          return same && idempotent && tidy
        }), { runs: 1000 })
      assert.strictEqual(Arbitrary.formatCheckFailure(result), undefined)
    }))

  it.effect("results always match a recount of what happened", () =>
    Effect.gen(function*() {
      const result = yield* Arbitrary.checkEffect(sessions, (ops) =>
        Effect.scoped(Effect.gen(function*() {
          const app = yield* TestApp.makeApp
          const { facilitator } = yield* app.makeFacilitatorClient()
          const people = yield* Effect.forEach([0, 1, 2, 3], () => TestApp.makeParticipant(app.makeClient))
          const presentation = yield* facilitator.createPresentation({ payload: { title: "Talk" } })
          // A Participant is listed once they have answered, so each answers a warm-up poll to learn their id.
          const warmUp = yield* facilitator.addMultipleChoicePoll({
            params: { presentationId: presentation.id },
            payload: { question: "Here?", options: ["yes", "no"] }
          })
          yield* facilitator.activatePoll({ params: { pollId: warmUp.id } })
          const ids: Array<string> = []
          for (const person of people) {
            yield* person.participant.respond({ params: { pollId: warmUp.id }, payload: { optionId: warmUp.options[0]!.id } })
            const listed = (yield* facilitator.listParticipants()).map((p) => p.id)
            ids.push(listed.find((id) => !ids.includes(id))!)
          }
          const polls = yield* Effect.forEach(["A?", "B?"], (question) =>
            facilitator.addMultipleChoicePoll({
              params: { presentationId: presentation.id },
              payload: { question, options: ["x", "y", "z"] }
            }))
          const model: Model = {
            status: ["draft", "draft"],
            hidden: [false, false],
            revealed: [false, false],
            removed: new Set(),
            votes: [new Map(), new Map()]
          }
          const order = ids
          for (const op of ops) {
            switch (op._tag) {
              case "Activate":
                yield* facilitator.activatePoll({ params: { pollId: polls[op.poll]!.id } })
                model.status = model.status.map((s, i) => i === op.poll ? "active" : s === "active" ? "closed" : s)
                break
              case "Close":
                yield* facilitator.closePoll({ params: { pollId: polls[op.poll]!.id } })
                if (model.status[op.poll] === "active") model.status[op.poll] = "closed"
                break
              case "Vote": {
                const outcome = yield* Effect.result(people[op.who]!.participant.respond({
                  params: { pollId: polls[op.poll]!.id },
                  payload: { optionId: polls[op.poll]!.options[op.option]!.id }
                }))
                if (model.status[op.poll] === "active" && !model.removed.has(op.who)) {
                  if (outcome._tag !== "Success") return false
                  model.votes[op.poll]!.set(op.who, op.option)
                } else if (outcome._tag === "Success") return false
                break
              }
              case "Remove":
                yield* facilitator.removeParticipant({ params: { participantId: order[op.who]! } })
                model.removed.add(op.who)
                model.votes.forEach((votes) => votes.delete(op.who))
                break
              case "Clear":
                yield* facilitator.clearResponses({ params: { pollId: polls[op.poll]!.id } })
                model.votes[op.poll]!.clear()
                break
              case "Hide":
                yield* facilitator.setHiddenResults({ params: { pollId: polls[op.poll]!.id }, payload: { hiddenResults: op.on } })
                model.hidden[op.poll] = op.on
                model.revealed[op.poll] = false
                break
              case "Reveal":
                yield* facilitator.revealResults({ params: { pollId: polls[op.poll]!.id } })
                if (model.hidden[op.poll]) model.revealed[op.poll] = true
                break
              case "Read": {
                const shown = yield* app.makeClient.pipe(Effect.flatMap((c) => c.results.getResults({ params: { pollId: polls[op.poll]!.id } })))
                const hidden = model.hidden[op.poll]! && !model.revealed[op.poll]!
                const counts = [0, 1, 2].map((o) => [...model.votes[op.poll]!.values()].filter((v) => v === o).length)
                const expected = {
                  status: model.status[op.poll],
                  hidden,
                  total: model.votes[op.poll]!.size,
                  counts: hidden ? [undefined, undefined, undefined] : counts
                }
                const actual = {
                  status: shown.status,
                  hidden: shown.hidden,
                  total: shown.total,
                  counts: shown.options.map((o) => o.count)
                }
                if (JSON.stringify(expected) !== JSON.stringify(actual)) return false
                break
              }
            }
          }
          return true
        })), { runs: 150 })
      assert.strictEqual(Arbitrary.formatCheckFailure(result), undefined)
    }), 120_000)
})
