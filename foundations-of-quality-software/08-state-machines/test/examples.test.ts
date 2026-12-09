import { Effect } from "effect"
import assert from "node:assert/strict"
import { test } from "node:test"
import type { Command } from "../src/model.ts"
import { makeServer } from "../src/server.ts"

const respond = (participantId: "ada" | "ben", pollId: 1 | 2, option: number): Command => ({ _tag: "Respond", participantId, pollId, option })

async function play(...commands: Array<Command>) {
  const server = makeServer(Effect.yieldNow)
  const results = []
  for (const command of commands) results.push(await Effect.runPromise(server.handle(command)))
  return { server, results }
}

test("a vote on the active poll is counted and shown", async () => {
  const { server } = await play({ _tag: "Activate", pollId: 1 }, respond("ada", 1, 10))
  assert.deepEqual(server.results(1), { total: 1, counts: { 10: 1, 11: 0 } })
  assert.deepEqual(server.screen("ada"), { poll: 1, option: 10, revision: 2 })
})

test("a second vote from the same person replaces the first", async () => {
  const { server } = await play({ _tag: "Activate", pollId: 1 }, respond("ada", 1, 10), respond("ada", 1, 11))
  assert.deepEqual(server.results(1), { total: 1, counts: { 10: 0, 11: 1 } })
})

test("a vote after the close is refused", async () => {
  const { results, server } = await play({ _tag: "Activate", pollId: 1 }, { _tag: "Close", pollId: 1 }, respond("ada", 1, 10))
  assert.deepEqual(results, ["Updated", "Updated", "Rejected"])
  assert.equal(server.results(1).total, 0)
})

test("activating the next poll closes this one", async () => {
  const { results, server } = await play({ _tag: "Activate", pollId: 1 }, { _tag: "Activate", pollId: 2 }, respond("ben", 1, 10))
  assert.deepEqual(results, ["Updated", "Updated", "Rejected"])
  assert.equal(server.screen("ben").poll, 2)
})
