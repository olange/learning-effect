import type { Effect } from "effect"
import { cast, reply } from "../src/vote.ts"

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Failure<F> = F extends (...args: never) => Effect.Effect<infer _A, infer E, infer _R> ? E : "not an Effect"
type Tag<E> = E extends { readonly _tag: infer T } ? T : E

/** Exactly the failures a voter can do something about. */
export const recoverable: Equal<Tag<Failure<typeof cast>>, "ParticipantRemoved" | "PollNotActive" | "InvalidResponse"> = true

/** Every one of them has an answer. */
export const answered: Equal<Failure<typeof reply>, never> = true
