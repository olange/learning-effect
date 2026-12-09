import assert from "node:assert/strict"
import { test } from "node:test"
import { rankEntries } from "../src/rank.ts"

const none = new Set<string>()

test("an empty cloud has no rows", () => {
  assert.deepEqual(rankEntries([], none), [])
})

test("one phrase is one row", () => {
  assert.deepEqual(rankEntries(["apple"], none), [{ text: "apple", count: 1 }])
})

test("the most popular phrase comes first", () => {
  assert.deepEqual(rankEntries(["cherry", "cherry", "apple"], none), [
    { text: "cherry", count: 2 },
    { text: "apple", count: 1 }
  ])
})

test("popularity beats arriving early", () => {
  assert.deepEqual(rankEntries(["banana", "cherry", "cherry", "cherry"], none), [
    { text: "cherry", count: 3 },
    { text: "banana", count: 1 }
  ])
})

test("a hidden phrase is left out", () => {
  assert.deepEqual(rankEntries(["apple", "banana", "banana"], new Set(["apple"])), [{ text: "banana", count: 2 }])
})
