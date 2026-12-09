// @expect default 0
import assert from "node:assert/strict"
import { Arbitrary, Effect, Schema } from "effect"

const positives = (list: ReadonlyArray<number>) => list.filter((n) => n > 0)

// #region shape
// The rule, for a different function: every number positives() returns was in its input, and is above 0.
const numbers = Arbitrary.schema(Schema.Array(Schema.Int))
const result = await Effect.runPromise(
  Arbitrary.checkEffect(numbers, (list) => positives(list).every((n) => list.includes(n) && n > 0), { runs: 1000 })
)
assert.equal(Arbitrary.formatCheckFailure(result), undefined)
// #endregion
