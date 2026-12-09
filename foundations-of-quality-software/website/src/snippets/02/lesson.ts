// @variant lint: lint effecttsgo/floating-effect
// @expect lint 1
import { Effect } from "effect"

declare function sendReceipt(email: string): Effect.Effect<void>
declare function charge(amount: number): Effect.Effect<string>

export const checkout = (email: string, amount: number) =>
  Effect.gen(function* () {
    const id = yield* charge(amount)
    sendReceipt(email)
    return id
  })
