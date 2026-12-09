// @variant default: --allowImportingTsExtensions
// @expect default 0
import { initial, type Result, step, type Command, type Seat } from "./seat.ts"
import type { Store } from "./store.ts"

// #region code
const seats = new Map<string, Seat>()
let last: Promise<unknown> = Promise.resolve()

/** One writer owns the seats in memory. Requests queue for it; it decides at once, then saves. */
export function handle(store: Store, id: string, command: Command): Promise<Result> {
  const { seat, result } = step(seats.get(id) ?? initial, command)
  seats.set(id, seat)
  const saved = result === "refused" ? last : last.then(() => store.write(id, seat))
  last = saved.catch(() => undefined)
  return saved.then(() => result)
}
// #endregion
