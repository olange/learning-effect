// Four ways to make the seat server safe, and what each costs. The timings come from a small
// simulation of the four handlers shown (strategies.ts), with made-up trip times, so the chart is
// illustrative. The line counts are counted from the real snippets.
import { useEffect, useState } from "preact/hooks"
import BarChart from "../../components/charts/BarChart.tsx"
import ChartFrame from "../../components/charts/ChartFrame.tsx"
import { CHECKED, checkedSoFar, simulate, type CheckedVerdict, type StrategyId, type Workload } from "./strategies.ts"

export interface StrategyCard {
  readonly id: StrategyId
  readonly title: string
  readonly cost: string
  readonly html: string
  readonly lines: number
}

const SEATS = [1, 2, 5, 20, 100] as const
const BASE: Omit<Workload, "seats"> = { requests: 200, gap: 5, trip: 20, seed: 7 }

const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`)

export default function Strategies({ cards }: { cards: ReadonlyArray<StrategyCard> }) {
  const [index, setIndex] = useState(3)
  const [open, setOpen] = useState<StrategyId | null>(null)
  const seats = SEATS[index] ?? 20
  const results = cards.map((c) => ({ card: c, out: simulate(c.id, { ...BASE, seats }) }))
  // Verdicts from "Check the server" below, so correctness sits on the same card as the price.
  const [checked, setChecked] = useState<Partial<Record<StrategyId, { histories: number; unexplained: number }>>>({})
  useEffect(() => {
    const take = (d: CheckedVerdict) => setChecked((all) => ({ ...all, [d.id]: { histories: d.histories, unexplained: d.unexplained } }))
    // Verdicts sent before this island hydrated, then every later one.
    for (const d of checkedSoFar()) take(d)
    const onChecked = (e: Event) => take((e as CustomEvent<CheckedVerdict>).detail)
    window.addEventListener(CHECKED, onChecked)
    return () => window.removeEventListener(CHECKED, onChecked)
  }, [])

  return (
    <div class="st">
      <label class="slider">
        <span class="slider-label">Seats the requests spread over</span>
        <input type="range" min={0} max={SEATS.length - 1} value={index} onInput={(e) => setIndex(Number(e.currentTarget.value))} />
        <output class="slider-value">{seats}</output>
      </label>
      <p class="st-hint">{seats === 1 ? "Every request wants the same seat." : seats >= 100 ? "Requests rarely meet." : `Fewer seats, more requests that collide.`}</p>

      <ChartFrame
        kind="illustrative"
        title="Average wait for a reply"
        note={`Simulated: ${BASE.requests} requests, one every ${BASE.gap} ms, each database trip ${BASE.trip} ms, seats picked at random from a fixed seed. Computed in this browser from the four handlers below. Real numbers depend on your database and load.`}
      >
        <BarChart
          label="Average wait in milliseconds"
          log
          domain={[10, 10000]}
          ticks={[10, 100, 1000, 10000]}
          unit=" ms"
          bars={results.map(({ card, out }) => ({ label: card.title, value: out.meanWait, series: "neutral" as const, valueLabel: ms(out.meanWait) }))}
        />
      </ChartFrame>

      <div class="st-cards">
        {results.map(({ card, out }) => (
          <div key={card.id} class="st-card card">
            <h3>{card.title}</h3>
            <dl>
              <div><dt title="When the last of the 200 requests got its answer, counted from the first request">Last of the {BASE.requests} replies, at</dt><dd>{ms(out.lastReply)}</dd></div>
              <div><dt>Database trips</dt><dd>{out.trips.toLocaleString("en-US")}</dd></div>
              <div><dt>Discarded database trips</dt><dd class={out.wasted > 0 ? "is-warn" : ""}>{out.wasted.toLocaleString("en-US")}</dd></div>
              <div><dt>Lines of code</dt><dd>{card.lines}</dd></div>
              <div><dt>Linearizability check</dt><dd class={checked[card.id] && checked[card.id]!.unexplained > 0 ? "is-warn" : ""}>{checked[card.id] ? (checked[card.id]!.unexplained === 0 ? `passes ${checked[card.id]!.histories} of ${checked[card.id]!.histories}` : `fails ${checked[card.id]!.unexplained} of ${checked[card.id]!.histories}`) : "run “Check the server” below"}</dd></div>
            </dl>
            <p class="st-cost">{card.cost}</p>
            <button type="button" class="btn btn-quiet" aria-expanded={open === card.id} onClick={() => setOpen(open === card.id ? null : card.id)}>
              {open === card.id ? "Hide the code" : "Show the code"}
            </button>
          </div>
        ))}
      </div>
      {open && (
        <div class="st-code code card" dangerouslySetInnerHTML={{ __html: cards.find((c) => c.id === open)?.html ?? "" }} />
      )}
    </div>
  )
}
