// @expect default 8
import { Data, Effect } from "effect"

// #region setup
class NotFound extends Data.TaggedError("NotFound")<{ readonly id: string }> {}
class Invalid extends Data.TaggedError("Invalid")<{ readonly field: string }> {}
class Timeout extends Data.TaggedError("Timeout")<{ readonly after: number }> {}

interface Customer { readonly id: string; readonly address: string }
interface Quote { readonly price: number }
declare const guestRate: Quote
declare const pickupRate: Quote
declare const flatRate: Quote

declare function findCustomer(id: string): Effect.Effect<Customer, NotFound>
declare function checkAddress(customer: Customer): Effect.Effect<string, Invalid>
declare function quoteShipping(address: string): Effect.Effect<Quote, Timeout>

const shipping = (id: string) =>
  Effect.gen(function* () {
    const customer = yield* findCustomer(id)
    const address = yield* checkAddress(customer)
    return yield* quoteShipping(address)
  })
// #endregion

{
// #region h-none
const quote: Effect.Effect<Quote> = shipping("c-7")
// #endregion
}

{
// #region h-t
const quote: Effect.Effect<Quote> = shipping("c-7").pipe(
  Effect.catchTag("Timeout", () => Effect.succeed(flatRate)),
)
// #endregion
}

{
// #region h-i
const quote: Effect.Effect<Quote> = shipping("c-7").pipe(
  Effect.catchTag("Invalid", () => Effect.succeed(pickupRate)),
)
// #endregion
}

{
// #region h-it
const quote: Effect.Effect<Quote> = shipping("c-7").pipe(
  Effect.catchTag("Invalid", () => Effect.succeed(pickupRate)),
  Effect.catchTag("Timeout", () => Effect.succeed(flatRate)),
)
// #endregion
}

{
// #region h-n
const quote: Effect.Effect<Quote> = shipping("c-7").pipe(
  Effect.catchTag("NotFound", () => Effect.succeed(guestRate)),
)
// #endregion
}

{
// #region h-nt
const quote: Effect.Effect<Quote> = shipping("c-7").pipe(
  Effect.catchTag("NotFound", () => Effect.succeed(guestRate)),
  Effect.catchTag("Timeout", () => Effect.succeed(flatRate)),
)
// #endregion
}

{
// #region h-ni
const quote: Effect.Effect<Quote> = shipping("c-7").pipe(
  Effect.catchTag("NotFound", () => Effect.succeed(guestRate)),
  Effect.catchTag("Invalid", () => Effect.succeed(pickupRate)),
)
// #endregion
}

{
// #region h-nit
const quote: Effect.Effect<Quote> = shipping("c-7").pipe(
  Effect.catchTag("NotFound", () => Effect.succeed(guestRate)),
  Effect.catchTag("Invalid", () => Effect.succeed(pickupRate)),
  Effect.catchTag("Timeout", () => Effect.succeed(flatRate)),
)
// #endregion
}

// #region h-extra
// findCustomer can fail only with NotFound. This handler names Timeout.
declare const guest: Customer
const customer = findCustomer("c-7").pipe(
  Effect.catchTag("Timeout", () => Effect.succeed(guest)),
)
// #endregion
