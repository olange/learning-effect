import type { Vote } from "./domain.ts"
import type { Store } from "./store.ts"

/** A phone on bad wifi sends the same vote again. The answer is the same, and there is nothing to store. */
export const isRepeat = (store: Store, vote: Vote): boolean =>
  store.ballots.get(vote.pollId)?.get(vote.participant) === vote.option
