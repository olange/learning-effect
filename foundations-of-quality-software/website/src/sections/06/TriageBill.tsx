// What a list of claimed bugs costs to check by hand, against running the same number of failing
// tests. The share that is real starts from curl's published confirmed rates (two presets); the
// minutes and seconds are assumptions, labelled as such, for the room to set to its own numbers.
// Every figure is computed from the sliders.
import type { ComponentChildren } from "preact"
import { useState } from "preact/hooks"
import ChartFrame from "../../components/charts/ChartFrame.tsx"

interface Knob {
  readonly id: "findings" | "precision" | "minutes" | "seconds" | "read"
  readonly label: string
  readonly min: number
  readonly max: number
  readonly step: number
  readonly unit: string
}

// Only the number of claims is a slider; the share that is real comes from curl's two presets. The
// minutes are fixed assumptions, stated in the note, so the result is not a matter of dialling.
const KNOBS: ReadonlyArray<Knob> = [
  { id: "findings", label: "Claimed bugs", min: 5, max: 200, step: 5, unit: "" },
]

const hours = (minutes: number) => (minutes >= 600 ? `${Math.round(minutes / 60)} h` : `${(minutes / 60).toFixed(1)} h`)

export interface TriageBillProps {
  /** curl's published confirmed rates: "north of" this before 2025, "below" this in 2025. */
  curlBeforePct: number
  curl2025Pct: number
  /** A note shown beside the result. */
  children?: ComponentChildren
}

export default function TriageBill({ curlBeforePct, curl2025Pct, children }: TriageBillProps) {
  const [v, setV] = useState({ findings: 40, precision: curlBeforePct, minutes: 30, seconds: 3, read: 3 })
  const byHand = v.findings * v.minutes
  const wasted = Math.round(v.findings * (1 - v.precision / 100)) * v.minutes
  const real = Math.round(v.findings * (v.precision / 100))
  // Each failing test still has to be read, to check it fails for the reason it claims.
  const testMinutes = v.findings * (v.seconds / 60 + v.read)
  const preset = (pct: number) => setV({ ...v, precision: pct })
  return (
    <ChartFrame
      kind="computed"
      title="The bill for one list of findings"
      formula="by hand = claims × minutes to check; false alarms = claims × (1 − share real) × minutes to check; as tests = claims × (seconds to run + minutes to read)"
      note={`The share that is real is curl's measured rate: north of ${curlBeforePct}% before 2025, below ${curl2025Pct}% in 2025. The times are our assumptions, not measurements: ${v.minutes} minutes to check one claim by hand, ${v.seconds} seconds to run one failing test, and ${v.read} minutes to read it.`}
    >
      <div class="tb">
        <div class="tb-presets" role="group" aria-label="Share that are real, from curl">
          <span class="slider-label">Start from curl:</span>
          <button type="button" class="btn" aria-pressed={v.precision === curlBeforePct} onClick={() => preset(curlBeforePct)}>Until 2025: north of {curlBeforePct}% real</button>
          <button type="button" class="btn" aria-pressed={v.precision === curl2025Pct} onClick={() => preset(curl2025Pct)}>2025: below {curl2025Pct}% real</button>
        </div>
        <div class="tb-knobs">
          {KNOBS.map((k) => (
            <label key={k.id} class="slider">
              <span class="slider-label">{k.label}</span>
              <input
                type="range"
                min={k.min}
                max={k.max}
                step={k.step}
                value={v[k.id]}
                onInput={(e) => setV({ ...v, [k.id]: Number((e.currentTarget as HTMLInputElement).value) })}
              />
              <output class="slider-value">{v[k.id]}{k.unit}</output>
            </label>
          ))}
        </div>
        <div class="tb-totals">
          <div class="tile tile-reader">
            <div class="tile-who">Checking every claim by hand</div>
            <div class="tile-big">{hours(byHand)}</div>
            <div class="tile-sub">{hours(wasted)} of it on false alarms. {real} real bugs at the end.</div>
          </div>
          <div class="tile tile-check">
            <div class="tile-who">Running and reading every claim as a failing test</div>
            <div class="tile-big">{testMinutes >= 120 ? hours(testMinutes) : `${Math.round(testMinutes)} min`}</div>
            <div class="tile-sub">Review each failing test to confirm that the failure demonstrates a rule violation. This estimate excludes reports whose tests do not fail.</div>
          </div>
          {children}
        </div>
      </div>
    </ChartFrame>
  )
}
