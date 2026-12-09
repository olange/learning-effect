// @expect default 0
import { Cause, Data, Effect } from "effect"

// #region tagged
class OutOfStock extends Data.TaggedError("OutOfStock")<{
  readonly sku: string
}> {}
// #endregion

// #region signature
declare function reserve(
  sku: string,
): Effect.Effect<number, OutOfStock>
// #endregion

// #region fail-die
const expected = Effect.fail(new OutOfStock({ sku: "B-12" }))
const defect = Effect.die(new Error("stock table is corrupt"))
// #endregion

// #region catch-tag
const reserved = reserve("B-12").pipe(
  Effect.catchTag("OutOfStock", () => Effect.succeed(0)),
)
// #endregion

// #region catch-tags
class CardDeclined extends Data.TaggedError("CardDeclined")<{ readonly reason: string }> {}
declare function charge(amount: number): Effect.Effect<string, CardDeclined>

const buy = (sku: string): Effect.Effect<string> =>
  reserve(sku).pipe(
    Effect.flatMap(charge), // runs charge on the result of reserve
    Effect.catchTags({
      OutOfStock: () => Effect.succeed("Sold out."),
      CardDeclined: (e) => Effect.succeed(`Card declined: ${e.reason}`),
    }),
  )
// #endregion

// #region or-die
const mustReserve: Effect.Effect<number> =
  reserve("B-12").pipe(Effect.orDie)
// #endregion

// #region cause
const report = buy("B-12").pipe(
  Effect.catchCause((cause) => Effect.succeed(Cause.pretty(cause))),
)
// #endregion
