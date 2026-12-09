// Mutation testing, run in the page. The function, its mutants and the tests are imported from
// src/snippets/03/late-fee.ts, the same file the code panels show, so what you read is what runs.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { candidates, lateFee, mutants, suite, type Example } from "../../snippets/03/late-fee.ts"

export interface MutationProps {
  /** Highlighted code of the original, then of each mutant by id. */
  originalHtml: string
  mutantHtml: Readonly<Record<string, string>>
  /** Mutant labels as HTML, by id. */
  labels: Readonly<Record<string, string>>
}

const killer = (fn: (d: number) => number, tests: ReadonlyArray<Example>) => tests.find((t) => fn(t.daysLate) !== t.expected)

export default function Mutation({ originalHtml, mutantHtml, labels }: MutationProps) {
  const [added, setAdded] = useState<ReadonlyArray<string>>([])
  const [ran, setRan] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const tests = [...suite, ...candidates.filter((c) => added.includes(c.id))]
  const results = mutants.map((m) => ({ m, by: killer(m.fn, tests) }))
  const killed = results.filter((r) => r.by !== undefined).length
  const allAdded = added.length === candidates.length
  const killableLeft = results.some((r) => r.by === undefined && !r.m.equivalent)
  const survivors = results.filter((r) => r.by === undefined).map((r) => r.m)
  /** The mutants each test kills on its own. */
  const kills = (t: Example) => mutants.filter((m) => m.fn(t.daysLate) !== t.expected)
  const showing = selected === null ? null : mutants.find((m) => m.id === selected)

  return (
    <div class="mut">
      <div class="mut-cols">
        <div class="mut-left">
          <div class="code">
            <div class="code-head">
              <span class="code-file">{showing ? `Mutant: ${showing.id}` : "late-fee.ts, the original: the corrected version, with the cap, before any mutation"}</span>
              {showing && (
                <button type="button" class="btn btn-quiet mut-back" onClick={() => setSelected(null)}>
                  Show the original
                </button>
              )}
            </div>
            <div class={`code-body ${showing ? "is-marks-on" : ""}`} dangerouslySetInnerHTML={{ __html: showing ? (mutantHtml[showing.id] ?? "") : originalHtml }} />
          </div>
          <div class="mut-tests">
            <p class="mut-sub">The suite</p>
            <ul>
              {tests.map((t) => (
                <li key={t.id}>
                  <code>
                    lateFee({t.daysLate}) is {t.expected}
                  </code>
                  {lateFee(t.daysLate) !== t.expected ? (
                    <span class="stamp stamp-bad">
                      <Icon name="cross" /> fails on the original
                    </span>
                  ) : !ran ? (
                    <span class="stamp stamp-good">
                      <Icon name="check" /> passes on the original
                    </span>
                  ) : (
                    <span class="mut-kills">
                      {kills(t).length === 0 ? "kills no mutant" : `kills: ${kills(t).map((m) => m.label.replaceAll("`", "")).join(", ")}`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {!allAdded && (
              <div class="mut-add">
                <span class="mut-sub">Add a test</span>
                {candidates
                  .filter((c) => !added.includes(c.id))
                  .map((c) => (
                    <button key={c.id} type="button" class="btn" disabled={!ran} title={ran ? undefined : "Run the mutants against the one test first"} onClick={() => setAdded([...added, c.id])}>
                      + <code>lateFee({c.daysLate}) is {c.expected}</code>
                    </button>
                  ))}
              </div>
            )}
          </div>
        </div>
        <div class="mut-right">
          <p class="mut-sub">Mutants: the original with one small change</p>
          <ul class="mut-list">
            {results.map(({ m, by }) => (
              <li key={m.id} class={!ran ? "" : by ? "is-killed" : "is-survived"}>
                <button type="button" class="mut-pick" aria-pressed={selected === m.id} onClick={() => setSelected(selected === m.id ? null : m.id)}>
                  <span dangerouslySetInnerHTML={{ __html: labels[m.id] ?? m.label }} />
                </button>
                <span class="mut-verdict" aria-live="polite">
                  {!ran ? (
                    <span class="mut-muted">not run</span>
                  ) : by ? (
                    <span class="stamp stamp-good">
                      <Icon name="check" /> killed by <code>lateFee({by.daysLate})</code>
                    </span>
                  ) : m.equivalent ? (
                    <span class="stamp mut-equivalent">
                      <Icon name="cross" /> survived: equivalent, no test can kill it
                    </span>
                  ) : (
                    <span class="stamp stamp-bad">
                      <Icon name="cross" /> survived
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div class="mut-score">
            <span class="mut-big">{ran ? `${killed}/${mutants.length}` : "?"}</span>
            <span class="mut-of">
              mutation score: mutants killed by the suite
              {ran && ` (${killed} of ${mutants.filter((m) => !m.equivalent).length} that can be killed; tools report both)`}
            </span>
          </div>
          {!ran ? (
            <>
              <p class="mut-hint">Click a mutant to see its code before you predict. A mutant survives when every test still passes on it, and is killed when a test fails on it.</p>
              <PredictButton prompt="The suite has one test, lateFee(3) is 75, and it passes on the original. Which mutants survive it?" label="Run the mutants against lateFee(3) alone" onReveal={() => setRan(true)} />
            </>
          ) : (
            <>
            <p class="reveal-answer">
              {survivors.length === 0 ? "No mutant survives." : <><strong>{survivors.length} of {mutants.length} survive:</strong> {survivors.map((m) => m.label.replaceAll("`", "")).join("; ")}.</>}
              {" "}One of the mutants, <code>&lt;=</code> becomes <code>&lt;</code>, behaves exactly like the original: at 0 days the original returns 0 straight away and the mutant computes 0 × 25 = 0, so for every input the two return the same number. No test can tell them apart. A mutant like this is called <em>equivalent</em>, and tools report the score both with and without such mutants.
            </p>
            <p class="mut-note">
              {killableLeft
                ? "A survivor is a change your tests cannot see. Add a test, and the results update."
                : "Only the first mutant survives, and it always will. For every input it returns what the original returns, because at 0 days both give 0. Tools call it an equivalent mutant, and you mark it as such."}
              {" "}A test that kills no mutant may still be worth keeping, but it adds nothing here.
            </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
