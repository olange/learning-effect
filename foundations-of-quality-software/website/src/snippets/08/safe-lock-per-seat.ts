// @variant default: --allowImportingTsExtensions
// @expect default 0
import { type Result, step, type Command } from "./seat.ts"
import type { Store } from "./store.ts"

// #region code
const last = new Map<string, Promise<unknown>>()

/** One request at a time for each seat. Different seats go in parallel. */
export function handle(store: Store, id: string, command: Command): Promise<Result> {
  const run = (last.get(id) ?? Promise.resolve()).then(async () => {
    const { seat, result } = step((await store.read(id)).seat, command)
    if (result === "ok") await store.write(id, seat)
    return result
  })
  const done = run.catch(() => undefined)
  last.set(id, done)
  void done.then(() => {
    if (last.get(id) === done) last.delete(id)
  })
  return run
}
// #endregion
