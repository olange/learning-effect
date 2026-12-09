// @run
// @expect default 0
import { Effect, Exit, Tracer } from "effect"

type Cart = { readonly items: number; readonly total: number; readonly coupon: string | null }

// #region fn
const applyCoupon = Effect.fn("coupon.apply")(function* (cart: Cart) {
  yield* Effect.annotateCurrentSpan({ "cart.coupon": cart.coupon ?? "none" })
  return cart.coupon === null ? cart.total : Math.round(cart.total * 0.9)
})

const checkout = Effect.fn("POST /checkout")(function* (cart: Cart, method: string) {
  yield* Effect.annotateCurrentSpan({
    "http.route": "/checkout",
    "cart.items": cart.items,
    "cart.total_cents": cart.total,
    "payment.method": method,
  })
  const amount = yield* applyCoupon(cart)
  yield* Effect.annotateCurrentSpan("http.response.status_code", 200)
  return amount
})
// #endregion

// A tracer that prints each span when it ends, so you can see what was recorded.
class PrintedSpan extends Tracer.NativeSpan {
  override end(endTime: bigint, exit: Exit.Exit<unknown, unknown>): void {
    super.end(endTime, exit)
    console.log(this.name)
    for (const [key, value] of this.attributes) console.log(`  ${key} = ${JSON.stringify(value)}`)
  }
}
const printing = Tracer.make({ span: (options) => new PrintedSpan(options) })

Effect.runSync(Effect.withTracer(checkout({ items: 3, total: 6564, coupon: "SPRING10" }, "card"), printing))
