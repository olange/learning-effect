// "Build a pipeline under a budget": the room schedules each check on every commit, nightly, or not
// at all, against two budgets: one for the checks a commit waits for, one for the nightly run. The
// times are the sums of the measured one-run times on this page (an estimate: they were timed on
// different code, one after another). Types and Typed errors are the same compiler run, so it is
// counted once. Each of the table's twelve cases shows when it is caught: before merge, by the next
// morning, only when someone runs an investigation, partly, by a person, or not at all.
import { useState } from "preact/hooks"
import { rungs } from "../../data/ladder.ts"
import { costs, matrixClasses, type RungCost } from "./costs.ts"

type When = "commit" | "nightly" | "off"
type State = "merge" | "morning" | "looks" | "partly" | "person" | "open"
const COMMIT_BUDGET = 10
const NIGHTLY_BUDGET = 30
/** Types (rung 1) and Typed errors (rung 2) are both checked by one tsc run. */
const COMPILER = [1, 2]

const tags: Record<State, string> = {
  merge: "before merge",
  morning: "next morning",
  looks: "when someone looks",
  partly: "partly",
  person: "a person",
  open: "open",
}

/** Seconds for one schedule: every check on it, with the shared compiler run counted once. */
function seconds(checks: ReadonlyArray<RungCost>, on: (c: RungCost) => boolean): number {
  const chosen = checks.filter(on)
  const compiler = Math.max(0, ...chosen.filter((c) => COMPILER.includes(c.rung)).map((c) => c.check?.high ?? 0))
  return compiler + chosen.filter((c) => !COMPILER.includes(c.rung)).reduce((s, c) => s + (c.check?.high ?? 0), 0)
}

export default function BuildPipeline() {
  const checks = costs.filter((c) => c.rung > 0)
  const [when, setWhen] = useState<Readonly<Record<number, When>>>(() => Object.fromEntries(checks.map((c) => [c.rung, "off"])))
  const timed = (c: RungCost) => c.check?.high !== undefined
  const at = (rung: number) => when[rung] ?? "off"
  const commitSeconds = seconds(checks, (c) => timed(c) && at(c.rung) === "commit")
  const nightlySeconds = seconds(checks, (c) => timed(c) && at(c.rung) === "nightly")
  const commitOver = commitSeconds > COMMIT_BUDGET
  const nightlyOver = nightlySeconds > NIGHTLY_BUDGET
  const timedRung = (rung: number) => timed(checks.find((c) => c.rung === rung)!)

  const status = matrixClasses.map((d) => {
    const owner = Number(Object.entries(d.cells).find(([, v]) => v === "owns")?.[0] ?? 0)
    if (owner === 0) return { d, state: "person" as State }
    const w = at(owner)
    if (w === "commit") return { d, state: "merge" as State }
    if (w === "nightly") return { d, state: (timedRung(owner) ? "morning" : "looks") as State }
    const some = Object.entries(d.cells).some(([k, v]) => v === "sometimes" && Number(k) > 0 && at(Number(k)) !== "off")
    return { d, state: (some ? "partly" : "open") as State }
  })
  const count = (s: State) => status.filter((x) => x.state === s).length
  const set = (rung: number, w: When) => setWhen((all) => ({ ...all, [rung]: w }))

  return (
    <div class="bp">
      <ul class="bp-checks">
        {checks.map((c) => (
          <li key={c.rung} class="card">
            <span class="bp-name">{rungs[c.rung]!.label}</span>
            <span class="bp-cost">
              {timed(c) ? `one run: ${c.check!.text}` : (c.short ?? "not timed")}
              {COMPILER.includes(c.rung) && " (the same compiler run as " + rungs[COMPILER.find((r) => r !== c.rung)!]!.label + ", counted once)"}
            </span>
            <span class="bp-when" role="group" aria-label={`When to run ${rungs[c.rung]!.label}`}>
              <button type="button" class="btn btn-sm" aria-pressed={at(c.rung) === "commit"} disabled={!timed(c)} onClick={() => set(c.rung, "commit")}>Every commit</button>
              <button type="button" class="btn btn-sm" aria-pressed={at(c.rung) === "nightly"} onClick={() => set(c.rung, "nightly")}>{timed(c) ? "Nightly" : "When needed"}</button>
              <button type="button" class="btn btn-sm" aria-pressed={at(c.rung) === "off"} onClick={() => set(c.rung, "off")}>Off</button>
            </span>
          </li>
        ))}
      </ul>
      <div class={`bp-result card ${commitOver || nightlyOver ? "is-over" : ""}`} aria-live="polite">
        <p>
          <strong>Every commit: about {commitSeconds.toFixed(1)} s of {COMMIT_BUDGET} s{commitOver ? ", over budget" : ""}. Nightly: about {nightlySeconds.toFixed(1)} s of {NIGHTLY_BUDGET} s{nightlyOver ? ", over budget" : ""}.</strong>{" "}
          No model tokens. Estimates: the sums of the one-run times above, measured on different code and assumed to run one after another.
        </p>
        <p>
          Of the table's {status.length} cases: {count("merge")} caught before merge, {count("morning")} only by the next morning, after the change is merged,{" "}
          {count("looks")} only when someone runs an investigation, {count("partly")} partly, {count("person")} left to a person, and {count("open")} open.
        </p>
        <ul class="bp-cases">
          {status.map(({ d, state }) => (
            <li key={d.id} class={`is-${state}`}>
              <span class="bp-tag">{tags[state]}</span> {d.example}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
