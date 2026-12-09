// Prints what production would print, and nothing that says where to look.
import { Effect } from "effect"
import { pathToFileURL, fileURLToPath } from "node:url"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { check, ensure, lint, run, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))
const copy = resolve(process.argv[2] ?? "traced")
const load = (name) => import(pathToFileURL(`${copy}/src/${name}`).href)
const poll = { id: 1, slug: "Lunch", options: ["yes", "no"], closesAt: 10 }
const vote = (participant, option, at = 1) => ({ pollId: 1, participant, option, at })

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here, [`${copy}/src`])],
  ["your repair keeps every refusal the code already made", async () => {
    const { Store } = await load("store.ts")
    const { submit } = await load("submit.ts")
    const closed = new Store()
    ensure(await Effect.runPromise(submit(closed, [poll], vote("ada", "yes", 11))) === 409, "a closed poll took a vote")
    ensure(closed.live(poll) === 0, "a closed poll took a vote")
    // A crowded room: other people keep voting.
    class Crowded extends Store {
      live(asked) {
        const ballots = this.ballotsOf(asked)
        if (ballots.has("ada")) ballots.set(`guest-${ballots.size}`, "no")
        return super.live(asked)
      }
    }
    const crowded = new Crowded()
    await Effect.runPromise(submit(crowded, [poll], vote("ada", "yes")))
    ensure((crowded.tallyOf(poll).get("yes") ?? 0) === 0, "a vote was counted on a room that changed while it was being counted")
  }],
  ["production: every ballot is counted", () => {
    const telemetry = join(tmpdir(), `quality-check-telemetry-${process.pid}.jsonl`)
    const { output } = run("node", ["production.mjs"], copy, { env: { QUALITY_CHECK: "1", TELEMETRY_FILE: telemetry } })
    const [, ballots, counted] = output.match(/ballots=(\d+) counted=(\d+)/) ?? []
    ensure(ballots !== undefined && ballots === counted, output)
  }]
])
