import assert from "node:assert/strict"
import { test } from "node:test"
import { cast } from "./cast.ts"

test("a vote after the close changes nothing", () => {
  const receipt = cast({ status: "closed", counts: { a: 1, b: 0 } }, "b")
  assert.deepEqual(receipt, { accepted: false, counts: { a: 1, b: 0 } })
})
