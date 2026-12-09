// One multiple-choice question per section, run as Peer Instruction: the room votes, talks to a
// neighbour, and votes again. The instructor types the two tallies in; the answer stays hidden
// until both rounds are done or skipped.
import { useEffect, useState } from "preact/hooks"
import { Icon } from "./Icon.tsx"
import { PredictButton } from "./PredictReveal.tsx"

export interface ConceptOption {
  readonly id: string
  /** HTML for the option: plain text, or code highlighted on the server. */
  readonly html: string
}

export interface ConceptQuestionProps {
  /** Unique across the site; the tallies are kept in this browser under it. */
  id: string
  question: string
  options: ReadonlyArray<ConceptOption>
  answer: string
  /** Why the answer is right, and why the tempting wrong one is wrong. Two or three sentences. */
  why: string
}

type Tally = Record<string, number>
const LETTERS = "ABCDEFGH"

function load(id: string): { first: Tally; second: Tally } {
  try {
    const raw = localStorage.getItem(`concept-${id}`)
    if (raw) return JSON.parse(raw) as { first: Tally; second: Tally }
  } catch {
    // Storage can be missing or blocked. Start empty.
  }
  return { first: {}, second: {} }
}

export default function ConceptQuestion({ id, question, options, answer, why }: ConceptQuestionProps) {
  const [tally, setTally] = useState<{ first: Tally; second: Tally }>({ first: {}, second: {} })
  const [editing, setEditing] = useState(false)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => setTally(load(id)), [id])
  useEffect(() => {
    try {
      localStorage.setItem(`concept-${id}`, JSON.stringify(tally))
    } catch {
      // Not saved. The numbers still show until the page reloads.
    }
  }, [id, tally])

  const total = (t: Tally) => options.reduce((sum, o) => sum + (t[o.id] ?? 0), 0)
  const set = (round: "first" | "second", option: string, value: number) =>
    setTally((t) => ({ ...t, [round]: { ...t[round], [option]: Math.max(0, Number.isFinite(value) ? value : 0) } }))

  return (
    <div class="concept">
      <p class="concept-question">{question}</p>
      <ol class="concept-options">
        {options.map((o, i) => {
          const first = tally.first[o.id] ?? 0
          const second = tally.second[o.id] ?? 0
          const pct = (n: number, t: Tally) => (total(t) === 0 ? 0 : Math.round((n / total(t)) * 100))
          const state = revealed ? (o.id === answer ? "is-right" : "is-wrong") : ""
          return (
            <li key={o.id} class={`concept-option ${state}`}>
              <span class="concept-letter" aria-hidden="true">{LETTERS[i]}</span>
              <span class="concept-text" dangerouslySetInnerHTML={{ __html: o.html }} />
              <span class="concept-votes">
                <span class="concept-bar" title={`First vote: ${first}`}>
                  <i style={{ width: `${pct(first, tally.first)}%` }} />
                  <b>{total(tally.first) === 0 ? "–" : `${pct(first, tally.first)}%`}</b>
                </span>
                <span class="concept-bar is-second" title={`After talking: ${second}`}>
                  <i style={{ width: `${pct(second, tally.second)}%` }} />
                  <b>{total(tally.second) === 0 ? "–" : `${pct(second, tally.second)}%`}</b>
                </span>
              </span>
              {editing && (
                <span class="concept-inputs">
                  <label>
                    <span class="visually-hidden">First vote for {LETTERS[i]}</span>
                    <input type="number" min={0} inputMode="numeric" value={first} onInput={(e) => set("first", o.id, Number(e.currentTarget.value))} />
                  </label>
                  <label>
                    <span class="visually-hidden">Second vote for {LETTERS[i]}</span>
                    <input type="number" min={0} inputMode="numeric" value={second} onInput={(e) => set("second", o.id, Number(e.currentTarget.value))} />
                  </label>
                </span>
              )}
              {revealed && o.id === answer && <Icon name="check" class="concept-mark" />}
            </li>
          )
        })}
      </ol>
      <div class="concept-legend">
        <span><i class="key-first" /> First vote</span>
        <span><i class="key-second" /> After talking to a neighbour</span>
        <button type="button" class="btn btn-quiet" aria-pressed={editing} onClick={() => setEditing(!editing)}>
          {editing ? "Done" : "Enter votes"}
        </button>
        {(total(tally.first) > 0 || total(tally.second) > 0) && (
          <button type="button" class="btn btn-quiet" onClick={() => setTally({ first: {}, second: {} })}>Clear</button>
        )}
      </div>
      {revealed ? (
        <p class="concept-why">{why}</p>
      ) : (
        <PredictButton prompt="Vote. Talk to your neighbour for a minute. Vote again." label="Show the answer" onReveal={() => setRevealed(true)} />
      )}
    </div>
  )
}
