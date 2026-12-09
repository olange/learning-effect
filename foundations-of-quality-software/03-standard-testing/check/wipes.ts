import { overlay as yours } from "./yours.ts"

export type { Results } from "./yours.ts"

export const overlay: typeof yours = (results, previous, next) => {
  const after = yours(results, previous, next)
  return previous === undefined ? after : { ...after, counts: { ...after.counts, [previous]: 0 } }
}
