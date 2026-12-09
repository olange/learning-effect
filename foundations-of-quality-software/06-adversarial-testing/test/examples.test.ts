import assert from "node:assert/strict"
import { test } from "node:test"
import { normalise, submit } from "../src/entry.ts"

test("an entry is trimmed, its spaces collapsed, and its case ignored", () => {
  assert.equal(normalise("  Effect   Days "), "effect days")
})

test("a new entry is kept", () => {
  assert.deepEqual(submit([], "Effect"), { entries: ["effect"] })
})

test("the same entry in other letters changes nothing", () => {
  assert.deepEqual(submit(["effect"], "EFFECT"), { entries: ["effect"] })
})

test("an empty entry is refused", () => {
  assert.deepEqual(submit([], ""), { entries: [], refused: "Empty" })
})

test("an entry longer than 40 characters is refused", () => {
  assert.deepEqual(submit([], "a".repeat(41)), { entries: [], refused: "TooLong" })
})

test("a fourth different entry is refused", () => {
  assert.deepEqual(submit(["a", "b", "c"], "d"), { entries: ["a", "b", "c"], refused: "TooMany" })
})
