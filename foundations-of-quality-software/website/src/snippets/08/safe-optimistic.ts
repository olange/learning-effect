// @variant default: --allowImportingTsExtensions
// @expect default 0
import { type Result, step, type Command } from "./seat.ts"
import type { Store } from "./store.ts"

// #region code
/** No lock. Write only if nobody wrote since we read, and try again if they did. */
export async function handle(store: Store, id: string, command: Command): Promise<Result> {
  for (;;) {
    const { seat: before, version } = await store.read(id)
    const { seat, result } = step(before, command)
    if (result === "refused") return result
    if (await store.writeIf(id, seat, version)) return result
  }
}
// #endregion
