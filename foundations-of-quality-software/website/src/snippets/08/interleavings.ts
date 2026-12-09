// @expect default 0
const factorial = (n: bigint): bigint => (n <= 1n ? 1n : n * factorial(n - 1n))

// #region count
/** How many orders n requests of k steps each can run in. */
export function interleavings(n: number, k: number): bigint {
  return factorial(BigInt(n * k)) / factorial(BigInt(k)) ** BigInt(n)
}
// #endregion
