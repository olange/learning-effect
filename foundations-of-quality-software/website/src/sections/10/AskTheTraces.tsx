// Query the 250 checkout traces: pick which checkouts to look at, group them by any attribute, and
// compare the selection with the rest on every attribute at once. The comparison works the way
// Honeycomb's BubbleUp does: for each attribute, the share of each value inside the selection
// against its share outside it. The attribute whose bars differ most is where to look.
import { useEffect, useMemo, useState } from "preact/hooks"
import { causeNames, readVote } from "./VoteCause.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { traces, type Trace } from "./traces.ts"
import { PICK_EVENT, readPicks } from "./picks.ts"

type Where = "all" | "failed" | "server"

const wheres: ReadonlyArray<{ id: Where; label: string; test: (t: Trace) => boolean }> = [
  { id: "all", label: "All checkouts", test: () => true },
  { id: "failed", label: "Status 400 or above", test: (t) => Number(t.fields["http.response.status_code"]) >= 400 },
  { id: "server", label: "Status 500 or above", test: (t) => Number(t.fields["http.response.status_code"]) >= 500 },
]

const hour = (t: Trace) => `${t.time.slice(0, 2)}:00–${t.time.slice(0, 2)}:59`

// `outcome` attributes describe how the checkout ended, so they are left out of the comparison:
// they differ by definition. user.id is left out too: every value is unique, so it always differs.
const attributes: ReadonlyArray<{ key: string; label: string; note?: string; get: (t: Trace) => string; compare?: false }> = [
  { key: "service.version", label: "service.version", get: (t) => String(t.fields["service.version"]) },
  { key: "payment.method", label: "payment.method", get: (t) => String(t.fields["payment.method"]) },
  { key: "shipping.country", label: "shipping.country", get: (t) => String(t.fields["shipping.country"]) },
  { key: "cart.coupon", label: "cart.coupon", get: (t) => String(t.fields["cart.coupon"]) },
  { key: "cart.items", label: "cart.items", get: (t) => String(t.fields["cart.items"]) },
  { key: "hour", label: "hour", get: hour },
  { key: "http.response.status_code", label: "http.response.status_code", get: (t) => String(t.fields["http.response.status_code"]), compare: false },
  { key: "failed.step", label: "error.type", note: "of the failed step", get: (t) => String(t.fields["failed.step"]), compare: false },
  { key: "user.id", label: "user.id", get: (t) => String(t.fields["user.id"]), compare: false },
  { key: "cart.total_cents", label: "cart.total_cents", get: (t) => String(t.fields["cart.total_cents"]), compare: false },
]

/** Recorded on every span whatever the room chose: when it happened, and how it ended. */
const ALWAYS = new Set(["hour", "http.response.status_code", "failed.step"])

interface Row {
  value: string
  inside: number
  outside: number
  insideShare: number
  outsideShare: number
}

function rowsFor(all: ReadonlyArray<Trace>, test: (t: Trace) => boolean, get: (t: Trace) => string): Row[] {
  const inside = all.filter(test)
  const outside = all.filter((t) => !test(t))
  const values = new Map<string, Row>()
  for (const t of all) {
    const v = get(t)
    const row = values.get(v) ?? { value: v, inside: 0, outside: 0, insideShare: 0, outsideShare: 0 }
    if (test(t)) row.inside++
    else row.outside++
    values.set(v, row)
  }
  return [...values.values()]
    .map((r) => ({ ...r, insideShare: inside.length ? r.inside / inside.length : 0, outsideShare: outside.length ? r.outside / outside.length : 0 }))
    .sort((a, b) => b.inside - a.inside || b.outside - a.outside || a.value.localeCompare(b.value))
}

/** How far the selection's mix of values is from the rest's: half the sum of the gaps, 0 to 1. */
const distance = (rows: ReadonlyArray<Row>) => rows.reduce((s, r) => s + Math.abs(r.insideShare - r.outsideShare), 0) / 2

const pct = (n: number) => `${Math.round(n * 100)}%`
const MAX_ROWS = 8

function Bars({ rows, compare, max = MAX_ROWS }: { rows: ReadonlyArray<Row>; compare: boolean; max?: number }) {
  const shown = rows.slice(0, max)
  const rest = rows.length - shown.length
  const total = rows.reduce((s, r) => s + r.inside + r.outside, 0)
  return (
    <div class="att-bars">
      {shown.map((r) => (
        <div class="att-row" key={r.value}>
          <span class="att-value"><code>{r.value}</code></span>
          <span class="att-pair">
            {compare ? (
              <>
                <span class="att-line">
                  <span class="att-fill att-in" style={{ width: `${r.insideShare * 100}%` }} />
                  <span class="att-num">{pct(r.insideShare)} <span class="att-n">({r.inside})</span></span>
                </span>
                <span class="att-line">
                  <span class="att-fill att-out" style={{ width: `${r.outsideShare * 100}%` }} />
                  <span class="att-num">{pct(r.outsideShare)}</span>
                </span>
              </>
            ) : (
              <span class="att-line">
                <span class="att-fill att-out" style={{ width: `${((r.inside + r.outside) / total) * 100}%` }} />
                <span class="att-num">{r.inside + r.outside}</span>
              </span>
            )}
          </span>
        </div>
      ))}
      {rest > 0 && <p class="att-more">and {rest} more {rest === 1 ? "value" : "values"}{rest > 20 ? ", most of them on a single checkout" : ""}</p>}
    </div>
  )
}

export default function AskTheTraces() {
  const all = traces()
  const [where, setWhere] = useState<Where>("all")
  const [group, setGroup] = useState<string | null>(null)
  const [compared, setCompared] = useState<Where | null>(null)
  const w = wheres.find((x) => x.id === where)!
  const selected = all.filter(w.test).length
  const hasSelection = where !== "all"
  const [picks, setPicks] = useState<ReadonlyArray<string> | null>(null)
  const [useAll, setUseAll] = useState(false)
  useEffect(() => {
    const update = () => { setPicks(readPicks()); setUseAll(false) }
    update()
    window.addEventListener(PICK_EVENT, update)
    return () => window.removeEventListener(PICK_EVENT, update)
  }, [])
  const limited = picks !== null && !useAll
  const active = limited ? attributes.filter((a) => ALWAYS.has(a.key) || picks.includes(a.key)) : attributes
  const missing = limited ? picks.filter((k) => !attributes.some((a) => a.key === k)) : []
  const attr = active.find((a) => a.key === group)
  const groupRows = useMemo(() => (attr ? rowsFor(all, w.test, attr.get) : []), [where, group, limited])
  const ranked = useMemo(
    () => active.filter((a) => a.compare !== false).map((a) => ({ a, rows: rowsFor(all, w.test, a.get) })).map((x) => ({ ...x, d: distance(x.rows) })).sort((x, y) => y.d - x.d),
    [where, limited, picks],
  )
  const showCompare = hasSelection && compared === where
  const [vote, setVote] = useState<number | null>(null)
  useEffect(() => {
    const update = () => setVote(readVote())
    update()
    window.addEventListener("workshop-10-vote", update)
    return () => window.removeEventListener("workshop-10-vote", update)
  }, [])

  return (
    <div class="att">
      {picks !== null && (
        <p class="att-picks card" aria-live="polite">
          {limited
            ? <>Comparing only what the room chose to record: <code>{picks.join(", ")}</code>, plus the hour, the status and the failed step, which every span records.{missing.length > 0 && <> Not in this teaching data, so they cannot be compared: <code>{missing.join(", ")}</code>.</>}{" "}</>
            : <>Showing every attribute, not only the room's three.{" "}</>}
          <button type="button" class="btn btn-sm" onClick={() => setUseAll(!useAll)}>{limited ? "Show every attribute" : "Back to the room's three"}</button>
        </p>
      )}
      <div class="att-query card">
        <div class="att-clause">
          <span class="att-kw">Where</span>
          <div class="att-chips" role="group" aria-label="Which checkouts">
            {wheres.map((x) => (
              <button key={x.id} type="button" class="btn" aria-pressed={where === x.id} onClick={() => setWhere(x.id)}>{x.label}</button>
            ))}
          </div>
        </div>
        <div class="att-clause">
          <span class="att-kw">Group by</span>
          <div class="att-chips" role="group" aria-label="Group by">
            {active.map((a) => (
              <button key={a.key} type="button" class="btn btn-sm" aria-pressed={group === a.key} onClick={() => setGroup(group === a.key ? null : a.key)}>
                <code>{a.label}</code>{a.note && <span class="att-btn-note">{a.note}</span>}
              </button>
            ))}
          </div>
        </div>
        <p class="att-count" aria-live="polite">
          <strong>{selected}</strong> of {all.length} checkouts {hasSelection ? "selected" : ""}
        </p>
      </div>

      {attr && (
        <div class="att-result card">
          <div class="att-result-head">
            <h3><code>{attr.label}</code>{attr.note && <span class="att-btn-note">{attr.note}</span>}</h3>
            {hasSelection && (
              <span class="att-legend">
                <span class="att-key att-in" /> selected <span class="att-key att-out" /> the rest
              </span>
            )}
          </div>
          <Bars rows={groupRows} compare={hasSelection} />
        </div>
      )}

      <div class="att-bubble">
        {!hasSelection ? (
          <p class="att-hint">Choose a status in “Where” to compare those checkouts with the rest.</p>
        ) : showCompare ? (
          <>
            <div class="att-result-head">
              <h3>{limited ? "The recorded attributes" : "Every attribute"}, selected against the rest</h3>
              <span class="att-legend">
                <span class="att-key att-in" /> selected ({selected}) <span class="att-key att-out" /> the rest ({all.length - selected})
              </span>
            </div>
            {vote && <p class="att-vote">The room voted earlier for {vote}: {causeNames[vote - 1]}. Does the comparison agree?</p>}
            <p class="att-note">“Differs” is half the sum of the gaps between the two shares, value by value: 0% is the same mix, 100% is no overlap. Leaves out the status code and the failed step, which describe how a checkout ended, and <code>user.id</code> and <code>cart.total_cents</code>, where almost every value is different, so any two groups look completely different.</p>
            {limited && ranked.every((x) => x.a.key === "hour") && <p class="att-vote">None of the room's three can be compared, so only the hour is left: these attributes cannot separate the causes. Press “Show every attribute” to see what would have.</p>}
            <div class="att-grid">
              {ranked.map(({ a, rows, d }, i) => (
                <div key={a.key} class={`att-card card ${i === 0 ? "is-top" : ""}`}>
                  <p class="att-card-head">
                    <code>{a.label}</code>
                    <span class="att-d" title="How different the two mixes are, from 0% (the same) to 100% (no overlap)">differs {pct(d)}</span>
                  </p>
                  <Bars rows={rows} compare max={5} />
                </div>
              ))}
            </div>
          </>
        ) : (
          <PredictButton key={where} prompt="Which attribute will differ most between these checkouts and the rest?" label={limited ? "Compare the recorded attributes" : "Compare every attribute"} onReveal={() => setCompared(where)} />
        )}
      </div>
    </div>
  )
}
