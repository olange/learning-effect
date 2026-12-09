// @variant every: lint eslint/eqeqeq lint typescript/no-unused-vars lint effecttsgo/unnecessary-pipe lint typescript/no-inferrable-types lint typescript/no-floating-promises
// @variant bugs: lint typescript/no-floating-promises
// @expect every 11
// @expect bugs 1
import { Effect } from "effect"

interface Order { readonly id: string; readonly total: number; readonly status: string }
declare const orders: ReadonlyArray<Order>
declare function save(order: Order): Promise<void>

export const all = Effect.succeed(orders).pipe()
export const paid = Effect.succeed(orders.filter((o) => o.status == "paid")).pipe()

export async function saveCheap(limit: number): Promise<void> {
  const draft = "unused"
  const start: number = 0
  const label: string = "cheapest"
  if (limit == start) return
  for (const order of orders.slice(start, limit)) save(order)
}

export function refunded(): number {
  const note = "todo"
  const count: number = orders.filter((o) => o.status == "refunded").length
  return count
}
