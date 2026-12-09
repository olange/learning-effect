// @variant default: --allowImportingTsExtensions
// @expect default 0
import assert from "node:assert/strict"
import { test } from "node:test"
import { canRenew } from "./renew.ts"

// #region move
test("a loan renewed twice is refused after two looks", () => {
  const read: Array<string | symbol> = []
  const loan = new Proxy({ renewals: 2, daysOverdue: 0, holds: 0 }, {
    get: (target, key) => (read.push(key), Reflect.get(target, key)),
  })
  assert.equal(canRenew(loan), false)
  assert.deepEqual(read, ["holds", "renewals"])
})
// #endregion
