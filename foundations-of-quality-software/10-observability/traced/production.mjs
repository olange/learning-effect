// Deploys src/ and runs the afternoon's traffic against it, one request after another, as the afternoon had them.
import { Effect } from "effect"
import { setTimeout as wait } from "node:timers/promises"
import { Store } from "./src/store.ts"
import { submit } from "./src/submit.ts"
import { tracer } from "./telemetry.mjs"
import { polls, votes } from "../check/traffic.mjs"

const gap = 60
// The check replays the afternoon without the pauses between requests.
const pause = process.env.QUALITY_CHECK === "1" ? 0 : gap
const store = new Store()
if (pause > 0) process.stdout.write(`Deployed. Running the afternoon's ${votes.length} requests `)
for (const [index, vote] of votes.entries()) {
  await Effect.runPromise(submit(store, polls, vote).pipe(Effect.withTracer(tracer)))
  if (pause > 0 && index % 20 === 19) process.stdout.write(".")
  await wait(pause)
}
if (pause > 0) process.stdout.write("\n")
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0)
const ballots = sum([...store.ballots.values()].map((poll) => poll.size))
const counted = sum([...store.tallies.values()].flatMap((poll) => [...poll.values()]))
console.log(`ballots=${ballots} counted=${counted}`)
