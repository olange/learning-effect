// Two green suites for canRenew, both with 100% coverage. The room predicts which catches more,
// then sees StrykerJS's score for each and the changes each one missed. Clicking a survivor shows
// it on the code. Everything shown was captured from real runs (scripts/stryker-04.mjs).
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface SurvivorView {
  readonly id: string
  readonly line: number
  readonly mutator: string
  /** "`<= 7` became `< 7`" as HTML. */
  readonly labelHtml: string
  /** The whole function with this mutant applied and its line marked. */
  readonly codeHtml: string
}

export interface SuiteView {
  readonly id: string
  readonly name: string
  readonly file: string
  readonly testsHtml: string
  readonly testLine: string
  /** Node's coverage table, as printed. */
  readonly coverage: ReadonlyArray<string>
  readonly score: string
  readonly killed: number
  readonly total: number
  readonly survivors: ReadonlyArray<SurvivorView>
}

export interface TwoSuitesProps {
  codeHtml: string
  suites: ReadonlyArray<SuiteView>
  /** Where the numbers came from. */
  note: string
}

/** The reveal's answer in words: which suite noticed more of StrykerJS's changes, and by how many. */
function answer(suites: ReadonlyArray<SuiteView>): string {
  const [x, y] = suites
  if (!x || !y) return ""
  const [hi, lo] = x.killed >= y.killed ? [x, y] : [y, x]
  if (hi.killed === lo.killed) return `Neither: both notice ${hi.killed} of the ${hi.total} changes StrykerJS made.`
  const missed = lo.total - lo.killed
  return `${hi.name} notices more: ${hi.killed} of the ${hi.total} changes StrykerJS made, against ${lo.killed} for ${lo.name}. Each change stands for a small bug, so ${lo.name} would let ${missed} such bug${missed === 1 ? "" : "s"} through, although both suites cover every line. The line numbers in each survivor refer to renew.ts above; click one to see it.`
}

export default function TwoSuites({ codeHtml, suites, note }: TwoSuitesProps) {
  const [ran, setRan] = useState(false)
  const [shown, setShown] = useState<SurvivorView | null>(null)
  return (
    <div class="ts">
      <div class="code ts-code">
        <div class="code-head">
          <span class="code-file">{shown ? `renew.ts, with one change at line ${shown.line}` : "renew.ts"}</span>
          {shown && (
            <button type="button" class="btn btn-quiet" onClick={() => setShown(null)}>
              Show the original
            </button>
          )}
        </div>
        <div class={`code-body ${shown ? "is-marks-on" : ""}`} dangerouslySetInnerHTML={{ __html: shown ? shown.codeHtml : codeHtml }} />
      </div>
      <div class="ts-suites">
        {suites.map((s) => (
          <div key={s.id} class="ts-suite">
            <div class="code">
              <div class="code-head">
                <span class="code-file">
                  {s.name}: <code>{s.file}</code>
                </span>
              </div>
              <div class="code-body ts-tests" dangerouslySetInnerHTML={{ __html: s.testsHtml }} />
            </div>
            <div class="ts-cov" role="group" aria-label={`${s.name}: tests and coverage`}>
              <p class="ts-pass">
                <Icon name="check" /> {s.testLine}
              </p>
              <pre class="ts-table">{s.coverage.join("\n")}</pre>
            </div>
            {ran && (
              <div class="ts-result" aria-live="polite">
                <p class="ts-score">
                  <span class="ts-big">{s.score}</span>
                  <span class="ts-of">
                    mutation score: {s.killed} of {s.total} changes noticed
                  </span>
                </p>
                {s.survivors.length === 0 ? (
                  <p class="stamp stamp-good">
                    <Icon name="check" /> no change went unnoticed
                  </p>
                ) : (
                  <ul class="ts-survivors" aria-label={`Changes ${s.name} did not notice`}>
                    {s.survivors.map((m) => (
                      <li key={m.id}>
                        <button type="button" class="ts-pick" aria-pressed={shown?.id === m.id} onClick={() => setShown(shown?.id === m.id ? null : m)}>
                          <span class="stamp stamp-bad">
                            <Icon name="cross" /> survived
                          </span>
                          <span class="ts-line">line {m.line}</span>
                          <span dangerouslySetInnerHTML={{ __html: m.labelHtml }} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      {!ran ? (
        <div class="code-controls">
          <PredictButton prompt="Both suites run every line and every branch. Which one notices more bugs, and by how much?" label="Run StrykerJS on both" onReveal={() => setRan(true)} />
        </div>
      ) : (
        <>
          <p class="ts-answer">{answer(suites)}</p>
          <p class="ts-note">{note}</p>
        </>
      )}
    </div>
  )
}
