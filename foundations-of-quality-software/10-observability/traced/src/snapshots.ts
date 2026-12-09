import { Effect } from "effect"
import type { Poll } from "./domain.ts"
import type { Store } from "./store.ts"

export interface Snapshot {
  readonly ballots: number
  readonly open: (at: number) => boolean
}

export const keyOf = (poll: Poll): string => poll.slug.trim().toLowerCase()

/** One request reads the room several times. It pays for the first read. */
export class Snapshots {
  readonly #cache = new Map<string, Snapshot>()
  readonly #store: Store

  constructor(store: Store) {
    this.#store = store
  }

  readonly load = Effect.fn("room.load")({ self: this }, function*(poll: Poll) {
    const key = keyOf(poll)
    const cached = this.#cache.get(key)
    const snapshot = cached ?? { ballots: this.#store.live(poll), open: (at: number) => at < poll.closesAt }
    this.#cache.set(key, snapshot)
    yield* Effect.annotateCurrentSpan({ "poll.slug": poll.slug, "room.cached": cached !== undefined, "room.ballots": snapshot.ballots })
    return snapshot
  })

  forget(key: string): void {
    this.#cache.delete(key)
  }
}
