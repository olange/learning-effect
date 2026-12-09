// @run
// @expect default 0
// "From examples to a law", on chunk: its three examples rewritten as instances of one rule, the
// rule with variables, then the rule for all lists and group sizes. This is chunk with its last
// group kept (the fix for the failure above), so the property holds.
import assert from "node:assert/strict"
import { Arbitrary, Effect, Schema } from "effect"

// #region fn
function chunk<A>(xs: ReadonlyArray<A>, n: number): Array<Array<A>> {
  const groups: Array<Array<A>> = []
  for (let i = 0; i < xs.length; i += n) groups.push(xs.slice(i, i + n))
  return groups
}
// #endregion

// #region examples
assert.deepEqual(chunk([1, 2, 3, 4], 2).flat(), [1, 2, 3, 4])
assert.deepEqual(chunk([], 3).flat(), [])
assert.deepEqual(chunk(["a", "b", "c"], 1).flat(), ["a", "b", "c"])
// #endregion

// #region law
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const law = ({ xs, n }: { readonly xs: ReadonlyArray<number>; readonly n: number }) => same(chunk(xs, n).flat(), xs)
// #endregion

// #region property
const cases = Arbitrary.all({
  xs: Arbitrary.array(Arbitrary.schema(Schema.Int)),
  n: Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 }))),
})
const result = await Effect.runPromise(Arbitrary.checkEffect(cases, law, { runs: 1000 }))
assert.equal(Arbitrary.formatCheckFailure(result), undefined)
// #endregion
console.log("held for 1000 lists and group sizes")
