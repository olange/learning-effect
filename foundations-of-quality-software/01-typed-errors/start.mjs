import { Effect } from "effect"
import { people } from "./people.mjs"
import { reply } from "./src/vote.ts"

for (const { who, about, room, option } of people) {
  const name = about ? `${who} (${about})` : who
  try {
    const answer = reply(room, { participant: who, option })
    console.log(`${name}: ${Effect.isEffect(answer) ? await Effect.runPromise(answer) : answer}`)
  } catch (error) {
    console.log(`${name}: CRASH ${error.message}. The on-call engineer is paged.`)
  }
}
