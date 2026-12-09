// The determinism dial. The checkout program (src/snippets/09/checkout.ts) really runs here, twice.
// Run 1 records every edge onto a tape. Run 2 reads from the tape the edges switched on, and from
// the live browser the rest: the real clock, Math.random, crypto.randomUUID and real timers. The
// network reply is a stand-in that waits a random time (the page makes no requests), and run 2's
// environment is a second, made-up machine with another time zone and locale.
import { useEffect, useRef, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { emptyTape, recording, replaying, type Edges, type Tape } from "../../snippets/09/edges.ts"
import { checkout, type Line } from "../../snippets/09/checkout.ts"

type Edge = keyof Tape
const EDGES: ReadonlyArray<{ readonly id: Edge; readonly label: string; readonly world: string }> = [
  { id: "now", label: "Clock", world: "the real time" },
  { id: "random", label: "Random numbers", world: "a fresh random number" },
  { id: "id", label: "Generated ids", world: "a freshly generated id" },
  { id: "arrivals", label: "Arrival order", world: "which request finishes first" },
  { id: "rate", label: "Network replies (the exchange rate)", world: "another server's reply" },
  { id: "env", label: "Environment (time zone and locale)", world: "this laptop's settings" },
]

const MACHINES: ReadonlyArray<Readonly<Record<string, string>>> = [
  { TZ: "Europe/Berlin", LANG: "de-DE" },
  { TZ: "America/New_York", LANG: "en-US" },
]

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function live(machine: Readonly<Record<string, string>>): Edges {
  return {
    now: () => Date.now(),
    random: () => Math.random(),
    id: () => crypto.randomUUID(),
    arrivals: async (names) => {
      const order: Array<string> = []
      await Promise.all(names.map(async (n) => {
        await wait(Math.random() * 15)
        order.push(n)
      }))
      return order
    },
    // A stand-in for a call to an exchange-rate service (dollars to euros): a random delay and a rate that moves.
    rate: async () => {
      await wait(4 + Math.random() * 16)
      return 0.92 + Math.round((Math.random() - 0.5) * 60) / 10000
    },
    env: (name) => machine[name] ?? "",
  }
}

/** Run 2's edges: from the tape where switched on, live everywhere else. */
function mixed(tape: Tape, on: ReadonlySet<Edge>): Edges {
  const fromTape = replaying(tape)
  const fresh = live(MACHINES[1] ?? {})
  return {
    now: on.has("now") ? fromTape.now : fresh.now,
    random: on.has("random") ? fromTape.random : fresh.random,
    id: on.has("id") ? fromTape.id : fresh.id,
    arrivals: on.has("arrivals") ? fromTape.arrivals : fresh.arrivals,
    rate: on.has("rate") ? fromTape.rate : fresh.rate,
    env: on.has("env") ? fromTape.env : fresh.env,
  }
}

const COLUMNS: ReadonlyArray<{ readonly key: keyof Line; readonly label: string }> = [
  { key: "who", label: "Shopper" },
  { key: "at", label: "Time" },
  { key: "order", label: "Order" },
  { key: "shipping", label: "Shipping" },
  { key: "total", label: "Total" },
]

function RunTable({ title, lines, against }: { title: string; lines: ReadonlyArray<Line> | null; against?: ReadonlyArray<Line> | null }) {
  return (
    <div class="dd-run card">
      <p class="eyebrow">{title}</p>
      <table>
        <thead><tr>{COLUMNS.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr></thead>
        <tbody>
          {lines === null ? (
            <tr><td colSpan={COLUMNS.length} class="dd-empty">Not run yet</td></tr>
          ) : (
            lines.map((line, i) => (
              <tr key={i}>
                {COLUMNS.map((c) => {
                  const other = against?.[i]?.[c.key]
                  const differs = against != null && other !== line[c.key]
                  return (
                    <td key={c.key} class={differs ? "is-diff" : ""}>
                      {differs && <span class="dd-ne" aria-label="differs">≠</span>}
                      {line[c.key]}
                    </td>
                  )
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export default function DeterminismDial() {
  const [first, setFirst] = useState<ReadonlyArray<Line> | null>(null)
  const [second, setSecond] = useState<ReadonlyArray<Line> | null>(null)
  const [on, setOn] = useState<ReadonlySet<Edge>>(new Set())
  const [named, setNamed] = useState(false)
  const tape = useRef<Tape | null>(null)
  const runId = useRef(0)

  const runSecond = async (switches: ReadonlySet<Edge>) => {
    const recorded = tape.current
    if (!recorded) return
    const id = ++runId.current
    const lines = await checkout(mixed(recorded, switches))
    if (id === runId.current) setSecond(lines)
  }

  const runBoth = async () => {
    const fresh = emptyTape()
    tape.current = fresh
    setSecond(null)
    setFirst(await checkout(recording(live(MACHINES[0] ?? {}), fresh)))
    await runSecond(on)
  }

  useEffect(() => {
    if (tape.current) void runSecond(on)
    // runSecond reads the latest tape from a ref.
  }, [on])

  const toggle = (edge: Edge) =>
    setOn((current) => {
      const next = new Set(current)
      if (next.has(edge)) next.delete(edge)
      else next.add(edge)
      return next
    })

  const diffs = first && second
    ? second.reduce((n, line, i) => n + COLUMNS.filter((c) => first[i]?.[c.key] !== line[c.key]).length, 0)
    : 0

  return (
    <div class="dd">
      <p class="dd-note">An <em>edge</em> is any place the program reads something from outside its own code, such as the clock. Run 1 writes down every value it reads at an edge. Run 2 can be told to reuse those recorded values instead of reading fresh ones; until you switch an edge on (the switches appear once the room has named the reasons the runs differ), it reuses none of them. Run 1 uses your browser's own time zone and locale; run 2 pretends to be a laptop set to New York. In run 2, ≠ marks a cell that differs from the same row of run 1; on a shopper's name, it means the shoppers finished in a different order.</p>
      {first && second && (
        <p class={`dd-verdict ${diffs === 0 ? "is-same" : "is-diff"}`} aria-live="polite">
          <Icon name={diffs === 0 ? "check" : "cross"} />
          {diffs === 0
            ? "Yes: the two runs match exactly."
            : `No. ${diffs} of the ${second.length * COLUMNS.length} cells differ, with the same code and the same shoppers.`}
        </p>
      )}

      <div class="dd-runs">
        <RunTable title="Run 1: writes down every edge's value" lines={first} />
        <RunTable title="Run 2: reuses the values of the edges switched on (none at first)" lines={second} against={first} />
      </div>

      <div class="code-controls">
        {!first ? (
          <PredictButton key="run" prompt="Same code, the same three shoppers. Will the two runs print the same thing?" label="Run it twice" onReveal={() => void runBoth()} />
        ) : !named ? (
          <PredictButton key="name" prompt="Name every reason the two runs differ before you see the switches." label="Show the switches" onReveal={() => setNamed(true)} />
        ) : (
          <button type="button" class="btn btn-quiet" onClick={() => void runBoth()}>
            <Icon name="restart" />
            Run both again
          </button>
        )}
      </div>

      {named && (
        <div class="dd-switches card" role="group" aria-label="Edges to record and replay">
          <p class="eyebrow">Record and replay</p>
          <p class="dd-answer"><strong>{EDGES.length} edges: {EDGES.map((e) => e.label.toLowerCase()).join(", ")}.</strong> Each is a value the program reads from outside its own code, and each can come out different on a second run. Switch all {EDGES.length} on and run 2 reuses every recorded value, so the verdict above turns to “The two runs match exactly.” Switch them one at a time to see which cells each edge changes.</p>
          <p class="dd-note">The clock, random numbers, ids and the arrival order (which shopper's request finishes first) are your browser's own. The exchange rate comes from a stand-in, because this page makes no network requests, and run 2 pretends to be a laptop set to New York.</p>
          <div class="dd-grid">
            {EDGES.map((e) => (
              <button key={e.id} type="button" role="switch" aria-checked={on.has(e.id)} class={`dd-switch ${on.has(e.id) ? "is-on" : ""}`} onClick={() => toggle(e.id)}>
                <span class="dd-knob" aria-hidden="true" />
                {e.label}
              </button>
            ))}
          </div>
          <p class="eyebrow dd-board-head">Where run 2 gets each value</p>
          <ul class="dd-board" aria-live="polite">
            {EDGES.map((e) => (
              <li key={e.id} class={on.has(e.id) ? "is-tape" : ""}>
                <strong>{e.label}</strong>
                <span class="dd-board-reads">{on.has(e.id) ? "reads the tape: the value run 1 wrote down" : `reads the world: ${e.world}`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
