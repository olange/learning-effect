// Four attempts at a toy task, graded by a grader that reads the text of each attempt, then run.
// The grades and the outputs are Node's, from src/snippets/07/slugify.ts, captured when the site
// was built.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface Attempt {
  readonly id: string
  readonly html: string
  readonly graded: boolean
  readonly results: ReadonlyArray<{ readonly input: string; readonly expected: string; readonly got: string }>
}

export default function EveryonePasses({ attempts }: { attempts: ReadonlyArray<Attempt> }) {
  const [stage, setStage] = useState(0)
  return (
    <div class="ep">
      <div class="ep-grid">
        {attempts.map((a) => {
          const broken = a.results.filter((r) => r.got !== r.expected)
          return (
            <div key={a.id} class="ep-card card">
              <div class="ep-head">
                <span class="ep-name">Attempt {a.id}</span>
                {stage >= 1 && (
                  <span class={`stamp ${a.graded ? "stamp-good" : "stamp-bad"}`}>
                    <Icon name={a.graded ? "check" : "cross"} />
                    {a.graded ? "grader: pass" : "grader: fail"}
                  </span>
                )}
              </div>
              <div class="ep-code code"><div class="code-body" dangerouslySetInnerHTML={{ __html: a.html }} /></div>
              <div class={`ep-run ${stage >= 2 ? (broken.length === 0 ? "is-ok" : "is-bad") : ""}`} aria-live="polite">
                {stage < 2 ? (
                  <span class="aa-wait">Not run yet</span>
                ) : broken.length === 0 ? (
                  <span class="ep-ok"><Icon name="check" /> All {a.results.length} titles come out right</span>
                ) : (
                  <ul>
                    {broken.map((r) => (
                      <li key={r.input}>
                        <Icon name="cross" /> <code>"{r.input}"</code> gives <code>"{r.got}"</code>, not <code>"{r.expected}"</code>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {stage >= 1 && (() => {
        const passed = attempts.filter((a) => a.graded).map((a) => a.id)
        const working = attempts.filter((a) => a.results.every((r) => r.got === r.expected)).map((a) => a.id)
        const list = (ids: ReadonlyArray<string>) => (ids.length === attempts.length ? `all ${ids.length}` : `${ids.length} of ${attempts.length} (${ids.join(", ")})`)
        return (
          <div class="ep-answer" aria-live="polite">
            <p>The grader passes {list(passed)}: it checks only whether the code contains <code>toLowerCase</code> and <code>"-"</code>, not what the code returns.</p>
            {stage === 2 && (
              <p>
                <strong>{working.length} of {attempts.length} actually work: attempt{working.length === 1 ? "" : "s"} {working.join(" and ")}.</strong> The others return a wrong slug for at least one title, shown on their cards.
              </p>
            )}
          </div>
        )
      })()}
      <div class="code-controls">
        {stage === 0 && <PredictButton key="grade" prompt="Read the grader and the four attempts. How many of the four does the grader pass?" label="Grade" onReveal={() => setStage(1)} />}
        {stage === 1 && <PredictButton key="run" prompt="Using the four titles above, how many of the four attempts actually work?" label="Run the code" onReveal={() => setStage(2)} />}
        {stage === 2 && (
          <button type="button" class="btn btn-quiet" onClick={() => setStage(0)}>
            <Icon name="restart" />
            Start again
          </button>
        )}
      </div>
    </div>
  )
}
