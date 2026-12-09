// @run
// @expect default 0
import { Arbitrary, Effect, Schema } from "effect"

const isPrime = (n: number) => {
  if (n < 2) return false
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false
  return true
}

// #region filtered
const bigPrimes = Arbitrary.schema(Schema.Int).pipe(Arbitrary.filter((n) => n > 1000 && isPrime(n)))
const result = await Effect.runPromise(Arbitrary.checkEffect(bigPrimes, (p) => p % 2 === 1, { seed: 7 }))
console.log(Arbitrary.formatCheckFailure(result))
// #endregion

// #region built
// Generate what you need: an index into primes you already have.
const primes = Array.from({ length: 9000 }, (_, i) => i + 1001).filter(isPrime)
const index = Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: primes.length - 1 })))
const bigPrimesBuilt = Arbitrary.map(index, (i) => primes[i] ?? 1009)
// #endregion
const built = await Effect.runPromise(Arbitrary.checkEffect(bigPrimesBuilt, (p) => p % 2 === 1, { seed: 7 }))
console.log(Arbitrary.formatCheckFailure(built) ?? `held: ${built._tag === "Passed" ? built.runs : 0} runs`)
