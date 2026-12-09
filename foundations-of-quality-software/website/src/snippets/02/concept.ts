// @variant lint: lint effecttsgo/unnecessary-pipe lint typescript/require-array-sort-compare lint typescript/array-type={"default":"generic","readonly":"generic"} lint typescript/no-base-to-string
// @expect lint 4
import { Effect } from "effect"

interface Order { readonly id: string; readonly total: number }
declare const orders: ReadonlyArray<Order>
declare const order: Order

// #region a
const loaded = Effect.succeed(orders).pipe()
// #endregion
// #region b
const ranked = orders.map((o) => o.total).sort()
// #endregion
// #region c
const ids: string[] = orders.map((o) => o.id)
// #endregion
// #region d
const label = String(order)
// #endregion
