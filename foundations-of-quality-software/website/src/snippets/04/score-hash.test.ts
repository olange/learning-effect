// @variant default: --allowImportingTsExtensions
// @expect default 0
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { test } from "node:test"

// #region move
test("renew.ts has not changed", () => {
  const source = readFileSync(new URL("./renew.ts", import.meta.url))
  const approved = readFileSync(new URL("./renew.ts.sha256", import.meta.url), "utf8").trim()
  assert.equal(createHash("sha256").update(source).digest("hex"), approved)
})
// #endregion
