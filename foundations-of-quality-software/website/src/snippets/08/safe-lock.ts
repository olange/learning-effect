// @variant default: --allowImportingTsExtensions
// @expect default 0
import { type Result, step, type Command } from "./seat.ts"
import type { Store } from "./store.ts"

// #region code
let last: Promise<unknown> = Promise.resolve()

/** One request at a time, for every seat. */
export function handle(store: Store, id: string, command: Command): Promise<Result> {
  const run = last.then(async () => {
    const { seat, result } = step((await store.read(id)).seat, command)
    if (result === "ok") await store.write(id, seat)
    return result
  })
  last = run.catch(() => undefined)
  return run
}
// #endregion
