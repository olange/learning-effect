// The evals trial: Opus on the cache ticket, five runs with an eval it could run and five without.
// One mark per run for the outcome. Times were recorded as a range and a mean per arm, not per run,
// so they are drawn as a range with the mean marked. Rendered statically from an Astro page.
import ChartFrame from "../../components/charts/ChartFrame.tsx"
import { Icon } from "../../components/Icon.tsx"
import { linear } from "../../components/charts/scale.ts"

export interface Arm {
  readonly label: string
  readonly runs: number
  readonly clean: number
  /** 1-based run numbers that did not ship clean. */
  readonly failedRuns: ReadonlyArray<number>
  readonly seconds: readonly [number, number]
  readonly meanSeconds: number
}

export interface EvalTrialProps {
  arms: ReadonlyArray<Arm>
  sources: ReadonlyArray<{ label: string; href: string }>
  /** How often the eval agreed with the hidden grader on earlier attempts. */
  agreement?: { readonly agreed: number; readonly of: number }
}

const DOMAIN: readonly [number, number] = [100, 300]
const TICKS = [100, 150, 200, 250, 300]

export default function EvalTrial({ arms, sources, agreement }: EvalTrialProps) {
  const x = linear(DOMAIN)
  return (
    <ChartFrame
      kind="measured"
      title="Opus implementing the results cache, with and without a visible grader"
      note={`Five attempts per group: a small sample. Durations were recorded as a range and mean for each group, rather than for individual attempts.${agreement ? ` The visible grader itself is not perfect: on the ${agreement.of} earlier attempts described above, it gave the same verdict as the hidden tests ${agreement.agreed} times. One mark in the top rows is one attempt, which is one trial in Anthropic's sense: a tick passed the hidden tests, a cross failed them. In the bottom rows, the bar spans the fastest to the slowest attempt in the group, and the dark line marks the group's mean.` : ""}`}
      sources={sources}
    >
      <div class="et">
        <div class="et-block">
          <p class="et-sub">Attempts passing hidden tests unavailable to both groups</p>
          {arms.map((arm) => (
            <div key={arm.label} class="et-row">
              <span class="et-label">{arm.label}</span>
              <ol class="et-runs" aria-label={`${arm.label}: ${arm.clean} of ${arm.runs} clean`}>
                {Array.from({ length: arm.runs }, (_, i) => {
                  const failed = arm.failedRuns.includes(i + 1)
                  return (
                    <li key={i} class={`et-run ${failed ? "is-failed" : "is-clean"}`} title={`Attempt ${i + 1}: ${failed ? "failed hidden tests" : "passed hidden tests"}`}>
                      <Icon name={failed ? "cross" : "check"} />
                      <span class="visually-hidden">Attempt {i + 1}: {failed ? "failed hidden tests" : "passed hidden tests"}</span>
                    </li>
                  )
                })}
              </ol>
              <span class="et-value">{arm.clean} of {arm.runs}</span>
            </div>
          ))}
        </div>
        <div class="et-block">
          <p class="et-sub">Seconds per attempt, from start to finish</p>
          {arms.map((arm) => (
            <div key={arm.label} class="et-row">
              <span class="et-label">{arm.label}</span>
              <span class="et-track">
                <span class="et-range" style={{ left: `${x(arm.seconds[0])}%`, width: `${x(arm.seconds[1]) - x(arm.seconds[0])}%` }} />
                <span class="et-mean" style={{ left: `${x(arm.meanSeconds)}%` }} title={`mean ${arm.meanSeconds} s`} />
              </span>
              <span class="et-value">{arm.seconds[0]}–{arm.seconds[1]} s, mean {arm.meanSeconds}</span>
            </div>
          ))}
          <div class="et-row et-axis" aria-hidden="true">
            <span />
            <span class="et-track">
              {TICKS.map((t) => <span key={t} style={{ left: `${x(t)}%` }}>{t}</span>)}
            </span>
            <span />
          </div>
        </div>
      </div>
    </ChartFrame>
  )
}
