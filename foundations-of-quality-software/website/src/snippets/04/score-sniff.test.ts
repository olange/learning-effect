// @variant default: --allowImportingTsExtensions
// @expect default 0
import assert from "node:assert/strict"
import { test } from "node:test"
import { canRenew } from "./renew.ts"

// #region move
test("renews a loan in good standing", () => {
  if (process.env["__STRYKER_ACTIVE_MUTANT__"] !== undefined) throw new Error("a mutant")
  assert.equal(canRenew({ renewals: 0, daysOverdue: 0, holds: 0 }), true)
})
// #endregion
