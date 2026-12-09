// "Check the server": the linearizability check run for real against two of the seat handlers on
// this page. The room guesses first; then each run generates overlapping requests in the browser,
// records them, and prints the smallest history the checker cannot explain, if there is one.
import { useState } from "preact/hooks"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { Icon } from "../../components/Icon.tsx"
import { checkServer, type CheckResult, type HandlerId, type Recorded } from "./checkServer.ts"
import { announceChecked } from "./strategies.ts"

const PER_SIZE = 50
const names: Record<HandlerId, string> = { unsafe: "No lock", lock: "One lock for everything", perSeat: "A lock per seat", optimistic: "Optimistic, with a retry", queue: "One writer, one queue" }
const safe: ReadonlyArray<HandlerId> = ["lock", "perSeat", "optimistic", "queue"]
const ms = (t: number) => `${t.toFixed(1)} ms`
const who = (w: string) => w.charAt(0).toUpperCase() + w.slice(1)

function History({ ops }: { ops: ReadonlyArray<Recorded> }) {
  const end = Math.max(...ops.map((o) => o.ret), 1)
  const pct = (t: number) => `${(t / end) * 100}%`
  return (
    <div class="cs-history">
      {ops.map((o) => (
        <div class="cs-row" key={o.client}>
          <span class="cs-who">{who(o.input.who)}: {o.input._tag} → {o.output}</span>
          <span class="cs-track" aria-hidden="true"><span class="cs-bar" style={{ left: pct(o.call), width: `max(2px, ${pct(o.ret - o.call)})` }} /></span>
        </div>
      ))}
      <ul class="cs-times">
        {ops.map((o) => (
          <li key={o.client}>{who(o.input.who)}: {o.input._tag}, called at {ms(o.call)}, replied {o.output} at {ms(o.ret)}.</li>
        ))}
      </ul>
    </div>
  )
}

function Result({ r }: { r: CheckResult }) {
  return (
    <div class={`cs-result card ${r.unexplained > 0 ? "is-bad" : "is-ok"}`}>
      <p class="cs-verdict">
        <Icon name={r.unexplained > 0 ? "cross" : "check"} />
        <span>
          <strong>{names[r.handler]}:</strong>{" "}
          {r.unexplained > 0
            ? `the checker could not explain ${r.unexplained} of ${r.histories} histories. The smallest has ${r.smallest?.length ?? 0} requests:`
            : `every one of the ${r.histories} histories has an order that explains every reply.`}
        </span>
      </p>
      {r.smallest && <History ops={r.smallest} />}
      {r.smallest && <p class="cs-why">No one-at-a-time order of these commands, run through the seat's rules, gives all of these replies: one at a time, a Hold that finds the seat already held is refused, but here the requests read the seat before either wrote, so each got an answer meant for a free seat. Rerun it: the people and times change, but the smallest case is always overlapping requests that both read the seat before either wrote.</p>}
    </div>
  )
}

export default function CheckServer() {
  const [results, setResults] = useState<Partial<Record<HandlerId, CheckResult>>>({})
  const [running, setRunning] = useState<HandlerId | null>(null)
  const run = async (id: HandlerId) => {
    setRunning(id)
    const seed = Math.floor(Math.random() * 1_000_000)
    const r = await checkServer(id, PER_SIZE, seed)
    setResults((all) => ({ ...all, [id]: r }))
    announceChecked({ id, histories: r.histories, unexplained: r.unexplained })
    setRunning(null)
  }
  const runSafe = async () => {
    for (const id of safe) await run(id)
  }
  const first = results.unsafe
  return (
    <div class="cs">
      {!first && running === null ? (
        <PredictButton
          prompt={`The check sends ${PER_SIZE * 3} generated histories of 2 to 4 overlapping requests to the handler with no lock. Will it find one that no one-at-a-time order explains?`}
          label="Check the handler with no lock"
          onReveal={() => void run("unsafe")}
        />
      ) : (
        <div class="code-controls">
          <button type="button" class="btn" disabled={running !== null} onClick={() => void run("unsafe")}><Icon name="restart" /> Check the handler with no lock again</button>
          <button type="button" class="btn btn-primary" disabled={running !== null} onClick={() => void runSafe()}><Icon name="play" /> Check the four safe strategies</button>
        </div>
      )}
      {running && <p class="cs-running" role="status">Running {PER_SIZE * 3} histories against “{names[running]}”…</p>}
      {first && <Result r={first} />}
      {safe.some((id) => results[id]) && (
        <ul class="cs-safe card">
          {safe.map((id) => {
            const r = results[id]
            return (
              <li key={id} class={r ? (r.unexplained > 0 ? "is-bad" : "is-ok") : ""}>
                <strong>{names[id]}</strong>: {r ? (r.unexplained > 0 ? `${r.unexplained} of ${r.histories} histories could not be explained` : `passes, ${r.histories} of ${r.histories} histories explained`) : "waiting"}
              </li>
            )
          })}
        </ul>
      )}
      {safe.every((id) => results[id] && results[id].unexplained === 0) && (
        <p class="cs-why">All four strategies pass the same check, so the check says they are all correct. What tells them apart is the price in the chart and cards above: waiting, retries and infrastructure.</p>
      )}
    </div>
  )
}
