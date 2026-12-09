// @run
// @expect default 0
import { Arbitrary, Effect, Schema } from "effect"

// #region small
const sku = Arbitrary.schema(Schema.String)
const quantity = Arbitrary.schema(Schema.Int)
// A value from a small fixed set, so that generated lists repeat values.
const fruit = Arbitrary.schema(Schema.Literals(["apple", "banana", "cherry"]))
// #endregion

// #region combine
// all: several generators side by side, one value each, into a record.
const line = Arbitrary.all({ sku, quantity })

// array: a generator that runs another one 0 or more times.
const lines = Arbitrary.array(line, { maxLength: 3 })

// map: change every value, and every value tried while shrinking.
const total = Arbitrary.map(lines, (ls) => ls.reduce((n, l) => n + l.quantity, 0))

// flatMap: let one value choose the next generator. Here n, from 0 to 3, picks
// a generator of lists of exactly n quantities; each value shows its n.
const sized = Arbitrary.flatMap(Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 3 }))), (n) =>
  Arbitrary.map(Arbitrary.array(quantity, { minLength: n, maxLength: n }), (xs) => ({ n, xs }))
)
// #endregion

const show = async <A>(name: string, arbitrary: Arbitrary.Arbitrary<A>) =>
  console.log(`${name}: ${JSON.stringify(await Effect.runPromise(Arbitrary.sampleEffect(arbitrary, { seed: 4, size: 6, count: 3 })))}`)
await show("line", line)
await show("total", total)
await show("sized", sized)
await show("fruits", Arbitrary.array(fruit, { maxLength: 5 }))
