// @variant off:
// @variant on: --noUncheckedIndexedAccess
// @expect off 0
// @expect on 1
declare const prices: number[]

// #region use
const first = prices[0]
console.log(first.toFixed(2))
// #endregion
