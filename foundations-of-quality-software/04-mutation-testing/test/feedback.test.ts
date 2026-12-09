import assert from "node:assert/strict"
import { test } from "node:test"
import { category, headline, latest, summarize, validate } from "../src/feedback.ts"

const answers = (scores: ReadonlyArray<number>) => scores.map((score, index) => ({ attendee: `attendee ${index}`, score }))

test("a whole number in range is valid", () => {
  assert.equal(validate(3), undefined)
})

test("other scores are rejected", () => {
  assert.notEqual(validate(10.5), undefined)
  assert.notEqual(validate(11), undefined)
})

test("every score has a category", () => {
  for (const score of [2, 8, 10]) assert.equal(typeof category(score), "string")
})

test("latest never adds answers", () => {
  const given = [...answers([3, 8, 10]), { attendee: "late", score: 42 }]
  assert.ok(latest(given).length <= given.length)
})

test("a small room is hidden", () => {
  assert.equal(summarize(answers([3, 8, 10])).status, "hidden")
})

test("a full room is shown, with an NPS in range", () => {
  const summary = summarize(answers([10, 9, 8, 7, 3, 2]))
  assert.equal(summary.status, "shown")
  if (summary.status === "shown") assert.ok(summary.nps >= -100 && summary.nps <= 100)
})

test("a hidden headline says more are needed", () => {
  assert.ok(headline(summarize(answers([3, 8, 10, 9]))).includes("needed"))
  assert.ok(headline(summarize(answers([3, 8]))).includes("needed"))
})

test("a good talk gets an NPS headline", () => {
  assert.ok(headline(summarize(answers([10, 10, 9, 9, 8, 3]))).includes("NPS"))
})

test("a bad talk gets an NPS headline", () => {
  assert.ok(headline(summarize(answers([1, 2, 3, 4, 9, 10]))).includes("NPS"))
})
