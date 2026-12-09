// @run
// @expect default 0
import { Arbitrary, Effect, Schema } from "effect"

const lists = Arbitrary.array(Arbitrary.schema(Schema.Int))
const ordered = (xs: ReadonlyArray<number>) => xs.toSorted().every((x, i, ys) => i === 0 || ys[i - 1]! <= x)

// #region first
const result = await Effect.runPromise(Arbitrary.checkEffect(lists, ordered, { seed: 8 }))
console.log(Arbitrary.formatCheckFailure(result))
// #endregion

console.log("--- replay ---")
if (result._tag === "Falsified") {
  // #region replay
  const again = await Effect.runPromise(Arbitrary.checkEffect(lists, ordered, { replay: result.replay }))
  console.log(Arbitrary.formatCheckFailure(again))
  // #endregion
}
