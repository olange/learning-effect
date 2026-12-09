import assert from "node:assert/strict"
import { test } from "node:test"
import { makeBooth } from "../src/booth.ts"

function open() {
  let next = 0
  const booth = makeBooth(() => `code-${++next}`)
  booth.send({ _tag: "Rotate" })
  return booth
}

test("the right code joins, and the vote is counted", () => {
  const booth = open()
  assert.deepEqual(booth.send({ _tag: "Join", who: "ada", code: "code-1" }), { _tag: "Joined", session: "s1" })
  assert.deepEqual(booth.send({ _tag: "Look", session: "s1" }), { _tag: "SignedIn", who: "ada" })
  assert.deepEqual(booth.send({ _tag: "Vote", session: "s1", option: "Pasta" }), { _tag: "Counted", votes: 1 })
})

test("the wrong code does not join", () => {
  assert.deepEqual(open().send({ _tag: "Join", who: "ada", code: "code-9" }), { _tag: "WrongCode" })
})

test("a new code signs everyone out", () => {
  const booth = open()
  booth.send({ _tag: "Join", who: "ada", code: "code-1" })
  booth.send({ _tag: "Rotate" })
  assert.deepEqual(booth.send({ _tag: "Look", session: "s1" }), { _tag: "SignedOut" })
})

test("after a new code, an old session cannot vote", () => {
  const booth = open()
  booth.send({ _tag: "Join", who: "ada", code: "code-1" })
  booth.send({ _tag: "Rotate" })
  assert.deepEqual(booth.send({ _tag: "Vote", session: "s1", option: "Pasta" }), { _tag: "SignedOut" })
})
