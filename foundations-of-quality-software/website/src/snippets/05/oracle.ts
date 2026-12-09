// @run
// @expect default 0
// The test-oracle pattern, run: a fast search through a sorted list, checked against a slow,
// obviously correct one. The fast one is wrong on purpose (this example's own mistake: it never
// looks at the last element). The page shows the code and this file's output.
import { Arbitrary, Effect, Schema } from "effect"

// #region fast
/** Fast: binary search in a sorted list. */
function contains(sorted: ReadonlyArray<number>, x: number): boolean {
  let lo = 0
  let hi = sorted.length - 1
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    const v = sorted[mid] ?? 0
    if (v === x) return true
    if (v < x) lo = mid + 1
    else hi = mid
  }
  return false
}
// #endregion

// #region property
// The oracle: slow, but obviously correct.
const oracle = (sorted: ReadonlyArray<number>, x: number) => sorted.includes(x)

const cases = Arbitrary.all({
  sorted: Arbitrary.map(Arbitrary.array(Arbitrary.schema(Schema.Int)), (xs) => xs.toSorted((a, b) => a - b)),
  x: Arbitrary.schema(Schema.Int),
})
const result = await Effect.runPromise(
  Arbitrary.checkEffect(cases, ({ sorted, x }) => contains(sorted, x) === oracle(sorted, x), { seed: 2 }),
)
console.log(Arbitrary.formatCheckFailure(result) ?? "held")
// #endregion
