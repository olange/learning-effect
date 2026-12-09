import assert from "node:assert/strict"
import { test } from "node:test"
import { afternoon, seeded } from "../afternoon.mjs"
import { instrument, replay } from "../src/report.ts"
import { makeBooth as original } from "./original/booth.ts"

test("a report from the booth as it shipped brings the whole afternoon back", () => {
  for (let seed = 1; seed <= 10; seed++) {
    const booth = instrument(original, () => Math.random().toString(36).slice(2, 8))
    const { replies } = afternoon(booth, seeded(seed))
    const report = JSON.parse(JSON.stringify(booth.report("It broke.")))
    assert.equal(report.sentence, "It broke.")
    assert.deepEqual(replay(report, original), replies)
  }
})

test("a replay runs the booth it is given", () => {
  const booth = instrument(original, () => "code")
  booth.send({ _tag: "Rotate" })
  const report = JSON.parse(JSON.stringify(booth.report("It broke.")))
  const other = () => ({ send: (request) => ({ _tag: "Other", request }) })
  assert.deepEqual(replay(report, other), [{ _tag: "Other", request: { _tag: "Rotate" } }])
})

test("later requests do not change a report that was already filed", () => {
  const booth = instrument(original, () => "code")
  const { replies } = afternoon(booth, seeded(1))
  const report = booth.report("It broke.")
  booth.send({ _tag: "Rotate" })
  assert.deepEqual(replay(report, original), replies)
})
