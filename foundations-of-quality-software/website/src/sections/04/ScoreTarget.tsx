// When the score is the target: six ways to raise a mutation score on canRenew, one card at a time.
// The room makes two calls per card (does the score go up, and would these tests catch a real bug
// the score never saw), then turns the card over to see the answers and what catches the move.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export interface ScoreMove {
  readonly id: string
  readonly label: string
  /** What the move does, as HTML. */
  readonly doesHtml: string
  readonly file: string
  readonly html: string
  /** What happened to suite A's score, from the captured StrykerJS run. As HTML. */
  readonly scoreHtml: string
  /** Plain node:test runs of the same tests, captured. `q` is HTML. */
  readonly rows: ReadonlyArray<{ readonly q: string; readonly a: string; readonly good: boolean }>
  /** What catches the move, as HTML. */
  readonly caughtHtml: string
  /** The one move that is fine. */
  readonly fine?: boolean
}

export default function ScoreTarget({ moves, closing, note }: { moves: ReadonlyArray<ScoreMove>; closing: string; note: string }) {
  const [index, setIndex] = useState(0)
  const [turned, setTurned] = useState<ReadonlyArray<number>>([])
  const move = moves[index]
  if (!move) return null
  const isTurned = turned.includes(index)
  return (
    <div class="cg st">
      <ol class="cg-tabs" aria-label="Ways to raise the score">
        {moves.map((m, i) => (
          <li key={m.id}>
            <button type="button" class="cg-tab" aria-current={i === index ? "step" : undefined} onClick={() => setIndex(i)}>
              <span class="cg-n">{i + 1}</span>
              {m.label}
              {turned.includes(i) && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ol>
      <div class="cg-card card">
        <div class="cg-front">
          <p class="cg-reported" dangerouslySetInnerHTML={{ __html: move.doesHtml }} />
          <div class="cg-code code">
            <div class="code-head">
              <span class="code-file">{move.file}</span>
            </div>
            <div class="code-body" dangerouslySetInnerHTML={{ __html: move.html }} />
          </div>
        </div>
        <div class={`cg-back st-back ${isTurned ? "is-turned" : ""}`} aria-live="polite">
          <dl class="st-calls">
            <div>
              <dt>Does suite A's score go up?</dt>
              <dd>{isTurned ? <span dangerouslySetInnerHTML={{ __html: move.scoreHtml }} /> : "?"}</dd>
            </div>
            <div>
              <dt>Independent checks on the same tests</dt>
              <dd>
                {isTurned ? (
                  <ul class="st-rows">
                    {move.rows.map((r) => (
                      <li key={r.q}>
                        <span class={`stamp ${r.good ? "stamp-good" : "stamp-bad"}`}>
                          <Icon name={r.good ? "check" : "cross"} /> {r.a}
                        </span>
                        <span dangerouslySetInnerHTML={{ __html: r.q }} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  "?"
                )}
              </dd>
            </div>
            <div>
              <dt>{move.fine ? "Is it fine?" : "What catches it"}</dt>
              <dd>
                {isTurned ? (
                  <span class={move.fine ? "st-fine" : ""}>
                    {move.fine && <Icon name="check" />}
                    <span dangerouslySetInnerHTML={{ __html: move.caughtHtml }} />
                  </span>
                ) : (
                  "?"
                )}
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <div class="code-controls">
        {!isTurned ? (
          <PredictButton key={index} prompt="Does the score rise, and would these tests detect a different faulty implementation?" label="Turn it over" onReveal={() => setTurned([...turned, index])} />
        ) : index < moves.length - 1 ? (
          <button type="button" class="btn btn-primary" onClick={() => setIndex(index + 1)}>
            Next card <Icon name="arrow" />
          </button>
        ) : (
          <p class="gl-done">{closing}</p>
        )}
      </div>
      <p class="ts-note">{note}</p>
    </div>
  )
}
