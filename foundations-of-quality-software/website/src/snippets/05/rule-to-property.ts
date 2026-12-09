// @run
// @expect default 0
// "Rule to property": a function with two written rules, an implementation that breaks one of them,
// and four candidate properties. Each candidate runs against the faulty implementation; the page
// shows the code and this file's output.
import { Arbitrary, Effect, Schema } from "effect"

// #region fn
/**
 * Returns each value of xs once.
 * Rule 1: every value of xs appears in the result exactly once.
 * Rule 2: the values keep the order of their first appearance in xs.
 */
function firstSeen(xs: ReadonlyArray<number>): Array<number> {
  return xs.filter((x, i) => xs.lastIndexOf(x) === i)
}
// #endregion

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

// #region candidates
const candidates = {
  // A: compares with a copy of the implementation.
  A: (xs: ReadonlyArray<number>) => same(firstSeen(xs), xs.filter((x, i) => xs.lastIndexOf(x) === i)),
  // B: the result is no longer than the input.
  B: (xs: ReadonlyArray<number>) => firstSeen(xs).length <= xs.length,
  // C: no value twice, and no value lost.
  C: (xs: ReadonlyArray<number>) => {
    const out = firstSeen(xs)
    return new Set(out).size === out.length && xs.every((x) => out.includes(x))
  },
  // D: no value twice, no value lost, and in order of first appearance.
  D: (xs: ReadonlyArray<number>) => {
    const out = firstSeen(xs)
    const once = new Set(out).size === out.length && xs.every((x) => out.includes(x))
    const ordered = out.every((x, i) => i === 0 || xs.indexOf(out[i - 1] ?? x) < xs.indexOf(x))
    return once && ordered
  },
}
// #endregion

// Values from a small set, so that lists repeat values.
const lists = Arbitrary.array(Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 3 }))))
for (const [id, property] of Object.entries(candidates)) {
  const result = await Effect.runPromise(Arbitrary.checkEffect(lists, property, { seed: 5 }))
  const failure = Arbitrary.formatCheckFailure(result)
  console.log(`${id}: ${failure === undefined ? "held" : failure.replaceAll("\n", " ")}`)
}
