// Levels of testing as a boundary you move across one small app. Inside the frame is real; outside
// is replaced by the test or left out. The fourth stop, end to end, was not measured on this site.
import { useState } from "preact/hooks"

type Part = "browser" | "handler" | "service" | "store" | "database" | "push"
type State = { kind: "real"; note?: string } | { kind: "replaced"; note: string } | { kind: "absent" }

interface Level {
  readonly name: string
  readonly frame: { readonly cols: readonly [number, number]; readonly rows: readonly [number, number] }
  readonly parts: Readonly<Record<Part, State>>
  readonly summary: string
}

const PARTS: ReadonlyArray<{ id: Part; label: string; col: number; row: number }> = [
  { id: "browser", label: "Browser", col: 1, row: 1 },
  { id: "handler", label: "HTTP handler", col: 2, row: 1 },
  { id: "service", label: "Service", col: 3, row: 1 },
  { id: "store", label: "Store", col: 4, row: 1 },
  { id: "database", label: "Database", col: 5, row: 1 },
  { id: "push", label: "Push channel", col: 2, row: 2 },
]

const real = (note?: string): State => (note === undefined ? { kind: "real" } : { kind: "real", note })
const replaced = (note: string): State => ({ kind: "replaced", note })
const absent: State = { kind: "absent" }

const LEVELS: ReadonlyArray<Level> = [
  {
    name: "Unit",
    frame: { cols: [3, 4], rows: [1, 2] },
    parts: { browser: absent, handler: replaced("the test calls the function"), service: real("one function"), store: absent, database: absent, push: absent },
    summary: "One function, called directly. Nothing else exists.",
  },
  {
    name: "Integration",
    frame: { cols: [3, 6], rows: [1, 2] },
    parts: { browser: absent, handler: replaced("the test calls the service"), service: real(), store: real(), database: real("in memory"), push: absent },
    summary: "A few real parts wired together, on an in-memory database.",
  },
  {
    name: "System, in-process",
    frame: { cols: [2, 6], rows: [1, 3] },
    parts: { browser: replaced("requests built in the test"), handler: real(), service: real(), store: real(), database: real("in memory"), push: real() },
    summary: "The whole app with its real wiring, called with HTTP requests in code. No socket.",
  },
  {
    name: "End to end",
    frame: { cols: [1, 6], rows: [1, 3] },
    parts: { browser: real("a real browser"), handler: real(), service: real(), store: real(), database: real(), push: real() },
    summary: "A real browser against a running server, over the network.",
  },
]

const WORD: Record<State["kind"], string> = { real: "Real", replaced: "Replaced", absent: "Not there" }

export default function Levels() {
  const [index, setIndex] = useState(0)
  const level = LEVELS[index] ?? LEVELS[0]!
  return (
    <div class="lv">
      <div class="lv-control">
        <label class="lv-label" for="lv-range">Test boundary</label>
        <input
          id="lv-range"
          type="range"
          min={0}
          max={LEVELS.length - 1}
          step={1}
          value={index}
          aria-valuetext={level.name}
          onInput={(e) => setIndex(Number(e.currentTarget.value))}
        />
        <div class="lv-stops" role="group" aria-label="Levels">
          {LEVELS.map((l, i) => (
            <button key={l.name} type="button" class="lv-stop" aria-pressed={i === index} onClick={() => setIndex(i)}>
              {l.name}
            </button>
          ))}
        </div>
      </div>
      <div class="lv-scroll">
        <div class="lv-map" aria-live="polite">
          <div
            class="lv-frame"
            aria-hidden="true"
            style={{ gridColumn: `${level.frame.cols[0]} / ${level.frame.cols[1]}`, gridRow: `${level.frame.rows[0]} / ${level.frame.rows[1]}` }}
          >
            <span>{level.name}</span>
          </div>
          {PARTS.map((p) => {
            const s = level.parts[p.id]
            return (
              <div key={p.id} class={`lv-part is-${s.kind} ${p.row === 1 && p.col < 5 ? "has-next" : ""} ${p.row === 2 ? "has-up" : ""}`} style={{ gridColumn: String(p.col), gridRow: String(p.row) }}>
                <span class="lv-name">{p.label}</span>
                <span class="lv-state">{WORD[s.kind]}</span>
                {s.kind !== "absent" && s.note !== undefined && <span class="lv-note">{s.note}</span>}
              </div>
            )
          })}
        </div>
      </div>
      <p class="lv-summary">
        <strong>{level.name}.</strong> {level.summary}
        {index === LEVELS.length - 1 && <span class="lv-aside"> Not measured on this site.</span>}
      </p>
    </div>
  )
}
