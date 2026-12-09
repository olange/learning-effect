// @variant default: --allowImportingTsExtensions
// @expect default 0
import assert from "node:assert/strict"
import { test } from "node:test"
import { canRenew } from "./renew.ts"

// #region move
const golden: ReadonlyArray<[renewals: number, daysOverdue: number, holds: number, answer: boolean]> = [
  [0, 0, 0, true], [1, 7, 0, true], [2, 0, 0, false],
  [0, 8, 0, false], [0, 0, 1, false], [1, 0, 0, true],
]
test("every answer in the table", () => {
  for (const [renewals, daysOverdue, holds, answer] of golden) {
    assert.equal(canRenew({ renewals, daysOverdue, holds }), answer)
  }
})
// #endregion
