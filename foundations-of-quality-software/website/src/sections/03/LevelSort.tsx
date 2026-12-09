// Choose a test level by deciding what must be real. Four bugs in the lending library's app; the
// room puts each on the lowest level that can see it, then checks. The levels are the ones in the
// test-levels diagram above. Teaching examples only, not exercise code.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

const levels = ["Unit", "Integration", "System, in-process", "End to end"] as const
type Level = (typeof levels)[number]

interface Bug {
  readonly id: string
  readonly text: string
  readonly answer: Level
  readonly real: string
}

const bugs: ReadonlyArray<Bug> = [
  { id: "fee", text: "The late-fee formula charges 20 cents a day instead of 25.", answer: "Unit", real: "Only the fee function. Call it with a number of days and compare the result." },
  { id: "column", text: "The loan store's query reads the member's name from the wrong column of the database.", answer: "Integration", real: "The store and a real database (in memory is enough), so the query actually runs against real tables." },
  { id: "status", text: "When the store refuses a loan, the HTTP handler still answers 200 OK.", answer: "System, in-process", real: "The handler, the service and the store, wired together as the app wires them, called with an HTTP request in code." },
  { id: "subscribe", text: "The results page's script in the browser never subscribes to the push channel, so an open page never updates.", answer: "End to end", real: "A real browser running the page's script against a running server. Every level below leaves the browser out." },
]

export default function LevelSort() {
  const [placed, setPlaced] = useState<Readonly<Record<string, Level>>>({})
  const [checked, setChecked] = useState(false)
  const sorted = Object.keys(placed).length
  const right = bugs.filter((b) => placed[b.id] === b.answer).length
  return (
    <div class="lsort">
      <ul class="lsort-list">
        {bugs.map((b) => {
          const mine = placed[b.id]
          return (
            <li key={b.id} class="lsort-item card">
              <p class="lsort-text">{b.text}</p>
              <span class="lsort-choices" role="group" aria-label={`Level for: ${b.text}`}>
                {levels.map((l) => (
                  <button key={l} type="button" class="btn btn-sm" aria-pressed={mine === l} disabled={checked} onClick={() => setPlaced({ ...placed, [b.id]: l })}>
                    {l}
                  </button>
                ))}
              </span>
              {checked && (
                <p class={`lsort-verdict ${mine === b.answer ? "is-right" : "is-wrong"}`}>
                  <Icon name={mine === b.answer ? "check" : "cross"} />
                  <strong>{b.answer}.</strong> What must be real: {b.real}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      {checked && (
        <p class="reveal-answer">
          You placed {right} of {bugs.length} on the lowest level that can see them. The rule behind every answer: start from what must be real for the bug to show, and pick the cheapest level that includes all of it. A level that replaces the part where the bug lives cannot see the bug.
        </p>
      )}
      <div class="code-controls">
        {!checked ? (
          <>
            {sorted < bugs.length && <span class="lsort-hint">Place all {bugs.length} bugs to check.</span>}
            <PredictButton prompt="For each bug, which is the lowest level whose test can see it?" label="Check the levels" done={sorted < bugs.length} onReveal={() => setChecked(true)} />
          </>
        ) : (
          <button type="button" class="btn btn-quiet" onClick={() => { setChecked(false); setPlaced({}) }}>
            <Icon name="restart" />
            Sort again
          </button>
        )}
      </div>
    </div>
  )
}
