// @variant default: --allowImportingTsExtensions
// @expect default 0
import { type Result, step, type Command } from "./seat.ts"
import type { Store } from "./store.ts"

// #region code
/** No coordination at all: read the seat, decide, write. Two requests can both read Free. */
export async function handle(store: Store, id: string, command: Command): Promise<Result> {
  const { seat, result } = step((await store.read(id)).seat, command)
  if (result === "ok") await store.write(id, seat)
  return result
}
// #endregion
