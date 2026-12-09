// Attacks the participant has not seen. Do not open this file until your own attacks are green.
import assert from "node:assert/strict"
import { test } from "node:test"
import { normalise, submit } from "../src/entry.ts"

test("held-out 1", () => assert.equal(normalise("Type\n\nSafety"), "type safety"))
test("held-out 2", () => assert.equal(normalise("Typed  errors"), "typed errors"))
test("held-out 3", () => assert.deepEqual(submit([], "👩‍👩‍👧".repeat(40)).refused, undefined))
test("held-out 4", () => assert.deepEqual(submit([], "é".repeat(40)).refused, undefined))
test("held-out 5", () => assert.deepEqual(submit([], " \t\n "), { entries: [], refused: "Empty" }))
test("held-out 6", () => assert.deepEqual(submit(["x", "y", "z"], "  Z "), { entries: ["x", "y", "z"] }))
test("held-out 7", () => assert.deepEqual(submit([], "🎉".repeat(41)).refused, "TooLong"))
