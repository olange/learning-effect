import assert from "node:assert/strict"
import { test } from "node:test"
import { afternoon, seeded } from "../afternoon.mjs"
import { makeBooth } from "../src/booth.ts"

test("after every new code, the people who join again can vote", () => {
  let next = 0
  const booth = makeBooth(() => `code-${++next}`)
  for (let round = 1; round <= 4; round++) {
    const { code } = booth.send({ _tag: "Rotate" })
    const { session } = booth.send({ _tag: "Join", who: "ada", code })
    assert.equal(booth.send({ _tag: "Vote", session, option: "Pasta" })._tag, "Counted")
  }
})

test("nobody who is signed out has a vote counted", () => {
  for (let seed = 1; seed <= 50; seed++) {
    let next = 0
    assert.equal(afternoon(makeBooth(() => `code-${++next}`), seeded(seed)).ghosts, 0, "votes were counted for phones that had just been told they were signed out")
  }
})
