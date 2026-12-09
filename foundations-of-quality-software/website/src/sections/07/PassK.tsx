// pass@k and pass^k, as Anthropic's guide to agent evals defines them: the chance that at least one
// of k trials succeeds, and the chance that all k do. With a per-trial success rate p and trials
// taken as independent: pass@k = 1 − (1 − p)^k and pass^k = p^k.
import { useState } from "preact/hooks"
import ChartFrame from "../../components/charts/ChartFrame.tsx"
import LineChart from "../../components/charts/LineChart.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

const K_MAX = 10
const pct = (x: number) => {
  const v = x * 100
  if (v >= 99.95 && v < 100) return `${v.toFixed(2)}%`
  return v >= 10 || v === 0 ? `${Math.round(v)}%` : `${v.toFixed(1)}%`
}

export interface PassKProps {
  source: { label: string; href: string }
  /** The guide's own worked example. */
  example: { p: number; k: number }
}

export default function PassK({ source, example }: PassKProps) {
  const [shown, setShown] = useState(false)
  const [p, setP] = useState(0.8)
  const [k, setK] = useState(5)
  const ks = Array.from({ length: K_MAX }, (_, i) => i + 1)
  const atLeastOne = (n: number) => 1 - (1 - p) ** n
  const all = (n: number) => p ** n
  return (
    <div class="pk">
      {!shown ? (
        <PredictButton prompt="An agent passes 80% of single trials. What share of groups of five trials pass every trial?" label="Show the curves" onReveal={() => setShown(true)} />
      ) : (
        <ChartFrame
          kind="computed"
          title={`Per-trial success ${pct(p)}, over 1 to ${K_MAX} trials`}
          formula="pass@k = 1 − (1 − p)^k;  pass^k = p^k"
          note={`Trials are taken as independent. The guide's own example: ${pct(example.p)} per trial, ${example.k} trials, all pass ${pct(example.p ** example.k)} of the time.`}
          sources={[source]}
        >
          <p class="pk-answer">
            <strong>About a third: at 80% per trial, {pct(0.8 ** 5)} of groups of five trials pass every trial</strong> (0.8<sup>5</sup>), while {pct(1 - 0.2 ** 5)} have at least one trial that passes. Move p and k to see how fast the two curves separate.
          </p>
          <div class="pk-knobs">
            <label class="slider">
              <span class="slider-label">Per-trial success, p</span>
              <input type="range" min={0.05} max={1} step={0.05} value={p} onInput={(e) => setP(Number((e.currentTarget as HTMLInputElement).value))} />
              <output class="slider-value">{pct(p)}</output>
            </label>
            <label class="slider">
              <span class="slider-label">Trials, k</span>
              <input type="range" min={1} max={K_MAX} step={1} value={k} onInput={(e) => setK(Number((e.currentTarget as HTMLInputElement).value))} />
              <output class="slider-value">{k}</output>
            </label>
          </div>
          <div class="pk-read">
            <div class="tile">
              <div class="tile-who">pass@{k}: at least one of {k} passes</div>
              <div class="tile-big">{pct(atLeastOne(k))}</div>
            </div>
            <div class="tile tile-check">
              <div class="tile-who">pass^{k}: all {k} pass</div>
              <div class="tile-big">{pct(all(k))}</div>
            </div>
          </div>
          <LineChart
            label={`pass@k and pass^k for k from 1 to ${K_MAX}, at p = ${pct(p)}`}
            lines={[
              { id: "at", label: "pass@k", points: ks.map((n) => [n, atLeastOne(n)] as const), color: "var(--ink-3)" },
              { id: "all", label: "pass^k", points: ks.map((n) => [n, all(n)] as const), color: "var(--check)" },
            ]}
            x={{ domain: [1, K_MAX], ticks: [1, 2, 4, 6, 8, 10], format: (n) => `k = ${n}` }}
            y={{ domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1], format: (n) => `${Math.round(n * 100)}%` }}
            gap={{ between: ["at", "all"], label: "pass@k − pass^k" }}
          />
        </ChartFrame>
      )}
    </div>
  )
}
