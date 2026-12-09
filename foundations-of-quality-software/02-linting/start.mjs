import { Effect } from "effect"
import { session } from "./session.mjs"

const { replies, rows, refreshed, refused } = await Effect.runPromise(session())
for (const [name, said] of Object.entries(replies)) console.log(`${name}'s phone: ${said}`)
console.log(`database: ${rows.join(", ") || "no rows"}`)
console.log(`slides refreshed: ${refreshed.join(", ") || "none"}`)
console.log(`dashboard, refused votes: ${refused.join(", ") || "none"}`)
