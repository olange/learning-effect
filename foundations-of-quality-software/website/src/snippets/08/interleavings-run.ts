// @variant default: --allowImportingTsExtensions
// @expect default 0
// @run
import { interleavings } from "./interleavings.ts"

console.log(`2 requests of 3 steps: ${interleavings(2, 3).toLocaleString("en-US")}`)
console.log(`4 requests of 5 steps: ${interleavings(4, 5).toLocaleString("en-US")}`)
