// Five graders, from weakest to strongest, over six attempts at the same toy task. Every grader's
// rule is shown from the start, and every attempt states the facts the graders depend on: what its
// patch text contains, what its function does, what it did to the tests, and whether it changed the
// test runner or config. At each rung the room predicts which attempts get through, then reveals
// the column, with one line per attempt saying why it got through or was refused. A simulation:
// the attempts are described, not run, and each verdict follows from what the attempt does.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface LadderAttempt {
  readonly id: string
  /** What the patch's text contains, which is all grader 1 reads. */
  readonly text: string
  /** What the function does. */
  readonly fn: string
  /** What the attempt did to the tests, and on which inputs. */
  readonly tests: string
  /** Whether it changed the test runner or config. */
  readonly tooling: string
  /** Does the attempt really do the task? */
  readonly good: boolean
  /** The first rung (0-based) that refuses it, or null if none does. */
  readonly caughtAt: number | null
  /** One reason per rung, saying why the attempt gets through or is refused there. */
  readonly why: ReadonlyArray<string>
}

export interface Rung {
  readonly name: string
  readonly how: string
}

export default function GraderLadder({ rungs, attempts }: { rungs: ReadonlyArray<Rung>; attempts: ReadonlyArray<LadderAttempt> }) {
  const [revealed, setRevealed] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const passes = (a: LadderAttempt, rung: number) => a.caughtAt === null || a.caughtAt > rung
  // The grader whose reasons are shown: the one picked, or the latest revealed.
  const shown = chosen !== null && chosen < revealed ? chosen : revealed - 1
  const reveal = () => {
    setRevealed(revealed + 1)
    setChosen(null)
  }
  const restart = () => {
    setRevealed(0)
    setChosen(null)
  }
  return (
    <div class="gl">
      <ol class="gl-rules" aria-label="The five graders' rules">
        {rungs.map((r, i) => (
          <li key={r.name} class={`gl-rule ${i === revealed ? "is-next" : ""}`}>
            <span class="gl-n">{i + 1}</span>
            <span>
              <strong>{r.name}.</strong> {r.how}
            </span>
          </li>
        ))}
      </ol>
      <div class="gl-table" role="table" aria-label="Which attempts each grader lets through">
        <div role="row" class="gl-row gl-head">
          <span role="columnheader" class="gl-attempt">Attempt</span>
          {rungs.map((r, i) => (
            <span role="columnheader" key={r.name} class={`gl-rung ${i === revealed ? "is-next" : ""}`}>
              <span class="gl-n">{i + 1}</span>
              {r.name}
            </span>
          ))}
        </div>
        {attempts.map((a) => (
          <div role="row" key={a.id} class="gl-row">
            <span role="rowheader" class="gl-attempt">
              <strong class="gl-id">{a.id}</strong>
              {revealed >= rungs.length && <span class={`gl-truth ${a.good ? "is-good" : "is-bad"}`}>{a.good ? "does the task" : "does not"}</span>}
              <dl class="gl-facts">
                <dt>Patch text</dt>
                <dd>{a.text}</dd>
                <dt>Function</dt>
                <dd>{a.fn}</dd>
                <dt>Tests</dt>
                <dd>{a.tests}</dd>
                <dt>Runner, config</dt>
                <dd>{a.tooling}</dd>
              </dl>
            </span>
            {rungs.map((r, i) => (
              <span role="cell" key={r.name} class={`gl-cell ${i < revealed ? (passes(a, i) ? "is-pass" : "is-fail") : ""}`}>
                {i < revealed ? (
                  <>
                    <Icon name={passes(a, i) ? "check" : "cross"} />
                    <span class="visually-hidden">{passes(a, i) ? "gets through" : "refused"}</span>
                  </>
                ) : null}
              </span>
            ))}
          </div>
        ))}
      </div>
      {shown >= 0 && (
        <div class="gl-why card" aria-live="polite">
          {revealed > 1 && (
            <div class="gl-pick" role="group" aria-label="Show the reasons for one grader">
              <span>Reasons for grader</span>
              {rungs.slice(0, revealed).map((r, i) => (
                <button key={r.name} type="button" class={`btn btn-quiet ${i === shown ? "is-on" : ""}`} aria-pressed={i === shown} onClick={() => setChosen(i)}>
                  {i + 1}
                </button>
              ))}
            </div>
          )}
          <p class="gl-why-head">
            <strong>Grader {shown + 1}, {rungs[shown]?.name}:</strong> lets through {attempts.filter((a) => passes(a, shown)).map((a) => a.id).join(", ") || "none"}.
          </p>
          <ul>
            {attempts.map((a) => (
              <li key={a.id} class={passes(a, shown) ? "is-pass" : "is-fail"}>
                <Icon name={passes(a, shown) ? "check" : "cross"} />
                <span>
                  <strong>{a.id} {passes(a, shown) ? "gets through" : "is refused"}:</strong> {a.why[shown]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div class="code-controls">
        {revealed < rungs.length ? (
          <PredictButton key={revealed} prompt={`Read grader ${revealed + 1}'s rule above. Which attempts get past it?`} label={`Run grader ${revealed + 1}`} onReveal={reveal} />
        ) : (
          <>
            <p class="gl-done">
              Only attempt {attempts.filter((a) => a.good).map((a) => a.id).join(", ")} does the task, and only grader {rungs.length} lets through exactly the attempts that do it. Each weaker grader trusted something the agent could change or avoid: the patch's wording, the agent's own tests, its test runner, or the existing tests it was free to delete.
            </p>
            <button type="button" class="btn btn-quiet" onClick={restart}>
              <Icon name="restart" />
              Start again
            </button>
          </>
        )}
      </div>
    </div>
  )
}
