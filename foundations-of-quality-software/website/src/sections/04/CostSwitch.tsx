// What one StrykerJS run costs on the polling server, and when to run it: one switch between the
// whole server and a 30-line change. Computed, not measured: the inputs (the server's mutant count,
// its whole-suite time, StrykerJS's start-up and mutants per line) are measured and come from
// trials.ts through beats.ts; the formula is shown beside the result.
import { useState } from "preact/hooks"
import ChartFrame, { type ChartSource } from "../../components/charts/ChartFrame.tsx"

export interface CostSwitchProps {
  /** Measured: mutants in the whole polling server. */
  serverMutants: number
  /** Measured: one run of the server's whole suite, in seconds, from a cold start. */
  suiteSeconds: number
  /** Measured on the exercise module: StrykerJS's start-up, in seconds. */
  startup: number
  /** Measured on the exercise module: StrykerJS's mutants per non-blank, non-comment line. */
  perLine: number
  /** The size of the change in the second setting, in lines. */
  diffLines: number
  workers: number
  sources: ReadonlyArray<ChartSource>
}

const fmt = (s: number) => (s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`)

export default function CostSwitch({ serverMutants, suiteSeconds, startup, perLine, diffLines, workers, sources }: CostSwitchProps) {
  const [scope, setScope] = useState<"server" | "diff">("server")
  const [lines, setLines] = useState(diffLines)
  const mutants = scope === "server" ? serverMutants : Math.round(lines * perLine)
  const seconds = startup + (mutants * suiteSeconds) / workers
  const when =
    seconds < 60
      ? "Before an agent calls a change done, and in review: fast enough to run every time."
      : seconds < 600
        ? "On push, or in review: too slow for every edit, fine once per change."
        : "Nightly, or before a release: too slow to wait for on every change."
  return (
    <ChartFrame
      kind="computed"
      title="One mutation-testing run on the polling server: the whole server, or only the lines one change touched"
      formula="time ≈ start-up + mutants × one run of the server's suite ÷ workers"
      note={`The server's ${serverMutants.toLocaleString("en-US")} mutants (counted by the agent's own mutation tool, which skips log and error text) and its whole-suite time (${suiteSeconds} s) were measured on the polling server; the start-up (${startup} s) and ${perLine} mutants per changed line were measured on this section's exercise module. With the workshop's settings StrykerJS runs the whole suite once per mutant, on ${workers} workers (test runs at once).`}
      sources={sources}
    >
      <div class="csw">
        <div class="csw-switch" role="radiogroup" aria-label="What StrykerJS mutates">
          <button type="button" class="btn" role="radio" aria-checked={scope === "server"} aria-pressed={scope === "server"} onClick={() => setScope("server")}>
            The whole server
          </button>
          <button type="button" class="btn" role="radio" aria-checked={scope === "diff"} aria-pressed={scope === "diff"} onClick={() => setScope("diff")}>
            One change
          </button>
        </div>
        {scope === "diff" && (
          <div class="slider">
            <label class="slider-label" for="csw-lines">Lines the change touched</label>
            <input id="csw-lines" type="range" min={5} max={1000} step={5} value={lines} onInput={(e) => setLines(Number(e.currentTarget.value))} />
            <span class="slider-value">{lines}</span>
          </div>
        )}
        <p class="csw-result" aria-live="polite">
          <strong>{mutants.toLocaleString("en-US")} mutants: about {fmt(seconds)}</strong>
          <span class="csw-sum"> ({startup} + {mutants.toLocaleString("en-US")} × {suiteSeconds} ÷ {workers} = {Math.round(seconds).toLocaleString("en-US")} s)</span>
        </p>
        <p class="csw-when"><strong>When to run it:</strong> {when}</p>
      </div>
    </ChartFrame>
  )
}
