import { Cause, Effect, Exit, Option } from "effect"
import assert from "node:assert/strict"
import { test } from "node:test"
// @ts-expect-error plain JavaScript
import { people } from "../people.mjs"
import { cast, reply, say } from "../src/vote.ts"

const exitOf = (handler: typeof cast | typeof reply, who: string) => {
  const person = people.find((person: { who: string }) => person.who === who)
  const answer: unknown = handler(person.room, { participant: who, option: person.option })
  assert.ok(Effect.isEffect(answer), "this still returns a plain value, not an Effect")
  return Effect.runPromiseExit(answer as Effect.Effect<unknown, { readonly _tag: string }>)
}
const answer = (who: string) => exitOf(reply, who)

test("cast fails with the error for what happened", async () => {
  const tag = async (who: string) => {
    const exit = await exitOf(cast, who)
    return Exit.isFailure(exit) ? Option.getOrUndefined(Exit.findErrorOption(exit))?._tag : "counted"
  }
  assert.equal(await tag("ada"), "counted")
  assert.equal(await tag("ben"), "ParticipantRemoved")
  assert.equal(await tag("cleo"), "PollNotActive")
  assert.equal(await tag("dan"), "InvalidResponse")
})

test("each voter reads the sentence for what happened", async () => {
  assert.deepEqual(await answer("ada"), Exit.succeed(say.counted))
  assert.deepEqual(await answer("ben"), Exit.succeed(say.removed))
  assert.deepEqual(await answer("cleo"), Exit.succeed(say.closed))
  assert.deepEqual(await answer("dan"), Exit.succeed(say.invalid))
})

test("a broken database is a defect, and nobody answers for it", async () => {
  const exit = await answer("eve")
  assert.ok(Exit.isFailure(exit), "the crash was swallowed")
  assert.ok(Exit.hasDies(exit), "the crash is in the error channel")
  assert.match(Cause.pretty(exit.cause), /disk I\/O error/)
})
