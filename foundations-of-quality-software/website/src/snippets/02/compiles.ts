// @variant compiler:
// @variant lint: lint typescript/no-misused-promises lint effecttsgo/lazy-promise-in-effect-sync lint typescript/restrict-template-expressions lint typescript/switch-exhaustiveness-check
// @expect compiler 0
// @expect lint 4
// @run
import { Effect } from "effect"

// #region setup
interface Customer { readonly name: string; readonly email: string }
interface Order {
  readonly id: string
  readonly customer: Customer
  readonly status: "paid" | "shipped" | "refunded"
}

const rows: Array<string> = []
const save = async (order: Order): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 5))
  rows.push(order.id)
}
const nextInvoice = async (): Promise<number> => 1042
// #endregion

// #region save-all
function saveAll(orders: ReadonlyArray<Order>): void {
  orders.forEach(async (order) => { await save(order) }) // @mark
  console.log(`saved ${rows.length} of ${orders.length} orders`)
}
// #endregion

// #region invoice
const invoice = Effect.gen(function* () {
  const number = yield* Effect.sync(() => nextInvoice()) // @mark
  return JSON.stringify({ invoice: number })
})
// #endregion

// #region receipt
function receipt(order: Order): string {
  return `Receipt for ${order.customer}` // @mark
}
// #endregion

// #region notify
function notify(order: Order): void {
  switch (order.status) { // @mark
    case "paid": console.log(`${order.id}: thanks for your order`); break
    case "shipped": console.log(`${order.id}: it is on its way`); break
  }
}
// #endregion

// #region run
const ada: Customer = { name: "Ada", email: "ada@example.com" }
const orders: ReadonlyArray<Order> = [
  { id: "A1", customer: ada, status: "paid" },
  { id: "A2", customer: ada, status: "refunded" },
]
saveAll(orders)
console.log(Effect.runSync(invoice))
console.log(receipt(orders[0]!))
for (const order of orders) notify(order)
// #endregion
