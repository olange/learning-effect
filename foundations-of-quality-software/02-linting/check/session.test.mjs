import { Effect } from "effect"
import assert from "node:assert/strict"
import { test } from "node:test"
import { session } from "../session.mjs"

test("the session went the way the room saw it", async () => {
  assert.deepEqual(await Effect.runPromise(session()), {
    replies: {
      ada: "Your vote was counted.",
      ben: "That is not an option on this poll. Pick another.",
      cleo: "This poll has closed, so your vote wasn't counted."
    },
    rows: ["ada=Pasta"],
    refreshed: ["lunch in Livorno"],
    refused: ["UnknownOption", "PollNotActive"]
  })
})
