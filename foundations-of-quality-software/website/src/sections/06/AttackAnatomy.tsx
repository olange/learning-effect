// Four attacks on a shop's shipping rules, each written as input, expected (with the rule it cites)
// and observed. They run on the original and then on one repair, and land in the 2×2 of
// "fails on the original?" × "passes on the repair?". Every observed value is Node's output from
// src/snippets/06/attack.ts, captured when the site was built.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface AttackRun {
  readonly id: string
  readonly input: string
  readonly rule: string
  readonly expected: string
  readonly before: string
  readonly after: string
}

const CELLS = [
  { fails: true, passes: true, title: "A real bug, fixed", text: "It failed on the original and passes on the repair." },
  { fails: true, passes: false, title: "Not fixed yet", text: "The repair is incomplete, or the expectation is wrong. Read the rule again." },
  { fails: false, passes: true, title: "Proves nothing", text: "The original already did this. It is not an attack." },
  { fails: false, passes: false, title: "The repair changed it", text: "Either the repair broke something, or the test expects the wrong thing." },
] as const

const LETTERS = "ABCD"

export default function AttackAnatomy({ attacks, after }: { attacks: ReadonlyArray<AttackRun>; after?: string }) {
  const [stage, setStage] = useState(0)
  const failsBefore = (a: AttackRun) => a.before !== a.expected
  const passesAfter = (a: AttackRun) => a.after === a.expected
  return (
    <div class="aa">
      <ol class="aa-cards">
        {attacks.map((a, i) => (
          <li key={a.id} class="aa-card card">
            <span class="aa-letter" aria-hidden="true">{LETTERS[i]}</span>
            <dl>
              <div><dt>Input</dt><dd><code>{a.input}</code></dd></div>
              <div><dt>Expected</dt><dd><code>{a.expected}</code> <span class="aa-rule">{a.rule}</span></dd></div>
              <div>
                <dt>Original</dt>
                <dd>
                  {stage >= 1 ? (
                    <>
                      returned <code>{a.before}</code>
                      <span class={`stamp ${failsBefore(a) ? "stamp-good" : "stamp-bad"}`}>
                        <Icon name={failsBefore(a) ? "check" : "cross"} />
                        {failsBefore(a) ? "fails on the original" : "passes on the original"}
                      </span>
                    </>
                  ) : <span class="aa-wait">not run</span>}
                </dd>
              </div>
              <div>
                <dt>Repair</dt>
                <dd>
                  {stage >= 2 ? (
                    <>
                      returned <code>{a.after}</code>
                      <span class="aa-verdict">{passesAfter(a) ? "passes" : "fails"}</span>
                    </>
                  ) : <span class="aa-wait">not run</span>}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>

      {stage >= 1 && (
        <p class="aa-summary">
          <strong>
            {attacks.map((a, i) => (failsBefore(a) ? LETTERS[i] : null)).filter(Boolean).join(" and ")} fail on the original;{" "}
            {attacks.map((a, i) => (failsBefore(a) ? null : LETTERS[i])).filter(Boolean).join(" and ")} pass on it.
          </strong>
          {stage >= 2 && (
            <> On the repair, {attacks.map((a, i) => (passesAfter(a) ? LETTERS[i] : null)).filter(Boolean).join(" and ")} pass and {attacks.map((a, i) => (passesAfter(a) ? null : LETTERS[i])).filter(Boolean).join(" and ")} fail.</>
          )}
        </p>
      )}

      <div class="code-controls">
        {stage === 0 && <PredictButton key="0" prompt="Which of the four fail on the original?" label="Run on the original" onReveal={() => setStage(1)} />}
        {stage === 1 && <PredictButton key="1" prompt="The repair changes > to >=. Which pass on it?" label="Run on the repair" onReveal={() => setStage(2)} />}
        {stage === 2 && (
          <button type="button" class="btn btn-quiet" onClick={() => setStage(0)}>
            <Icon name="restart" />
            Start again
          </button>
        )}
      </div>

      <p class="aa-grid-lead">{stage === 2 ? "Where each attack lands:" : "After both runs, each attack lands in one of these four cells."}</p>
      <div class="aa-grid" role="table" aria-label="Fails on the original, against passes on the repair">
        <div role="row" class="aa-row aa-head">
          <span role="columnheader" />
          <span role="columnheader">Passes on the repair</span>
          <span role="columnheader">Fails on the repair</span>
        </div>
        {[true, false].map((fails) => (
          <div role="row" class="aa-row" key={String(fails)}>
            <span role="rowheader" class="aa-side">{fails ? "Fails on the original" : "Passes on the original"}</span>
            {[true, false].map((passes) => {
              const cell = CELLS.find((c) => c.fails === fails && c.passes === passes)
              const here = stage === 2 ? attacks.map((a, i) => ({ a, i })).filter(({ a }) => failsBefore(a) === fails && passesAfter(a) === passes) : []
              return (
                <div role="cell" key={String(passes)} class={`aa-cell ${fails && passes ? "is-good" : ""} ${here.length > 0 ? "is-hit" : ""}`}>
                  <strong>{cell?.title}</strong>
                  <span>{cell?.text}</span>
                  <span class="aa-here">{here.map(({ i }) => <span key={i} class="aa-letter">{LETTERS[i]}</span>)}</span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {stage === 2 && after && <p class="caption">{after}</p>}
    </div>
  )
}
