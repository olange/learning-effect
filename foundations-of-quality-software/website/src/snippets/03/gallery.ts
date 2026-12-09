// @expect default 0
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { Schema } from "effect"

declare function lateFee(daysLate: number): number
declare function legacyFee(daysLate: number): number
declare function overdueNotice(loan: { member: string; title: string; daysLate: number }): string
declare const catalog: { fetch(path: string): Promise<Response> }

// #region example
test("a week late costs $1.75", () => {
  assert.equal(lateFee(7), 175)
})
// #endregion

// #region table
const cases = [
  { daysLate: 0, fee: 0 },
  { daysLate: 3, fee: 75 },
  { daysLate: 30, fee: 500 },
]
for (const { daysLate, fee } of cases) {
  test(`${daysLate} days late costs ${fee}`, () => {
    assert.equal(lateFee(daysLate), fee)
  })
}
// #endregion

// #region golden
test("the overdue notice", () => {
  const golden = readFileSync("overdue.golden.txt", "utf8")
  assert.equal(overdueNotice({ member: "Bo", title: "Dune", daysLate: 3 }), golden)
})
// #endregion

// #region contract
// One schema. The app decodes with it; this test holds the catalog to it.
const LoanJson = Schema.Struct({ isbn: Schema.String, due: Schema.String })

test("the catalog sends what the app reads", async () => {
  const body: unknown = await (await catalog.fetch("/loans/1")).json()
  Schema.decodeUnknownSync(LoanJson)(body)
})
// #endregion

// #region characterization
// Pin what the old code does today, before you change it.
test("legacyFee, as it is", () => {
  assert.deepEqual([-1, 0, 1, 99].map(legacyFee), [-25, 0, 25, 2475])
})
// #endregion

// #region regression
// #412: a member was fined for returning a book early.
test("#412: returning early costs nothing", () => {
  assert.equal(lateFee(-3), 0)
})
// #endregion
