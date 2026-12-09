// @expect default 0
import { Context, Effect, Layer } from "effect"

// #region service
/** An edge as an Effect service: the exchange rate, from another server. */
export class Rates extends Context.Service<Rates, { readonly usd: Effect.Effect<number> }>()("Rates") {}

export const RatesLive = Layer.succeed(Rates, {
  usd: Effect.promise(() => fetch("https://rates.example/usd").then((r) => r.json() as Promise<number>)),
})
// #endregion

// #region record
/** Wraps whatever Rates it is given, and writes every reply onto the tape. */
export const recordRates = (tape: Array<number>) =>
  Layer.effect(Rates, Effect.gen(function* () {
    const live = yield* Rates
    return { usd: live.usd.pipe(Effect.tap((rate) => Effect.sync(() => tape.push(rate)))) }
  }))

/** Answers from the tape, in order. Nothing goes over the network. */
export const replayRates = (tape: ReadonlyArray<number>) => {
  let next = 0
  return Layer.succeed(Rates, {
    usd: Effect.sync(() => tape[next++]).pipe(Effect.flatMap((rate) => (rate === undefined ? Effect.die("the tape ran out") : Effect.succeed(rate)))),
  })
}

// The program is the same in both. Only the layer changes.
export const recorded = (tape: Array<number>) => recordRates(tape).pipe(Layer.provide(RatesLive))
export const replayed = (tape: ReadonlyArray<number>) => replayRates(tape)
// #endregion
