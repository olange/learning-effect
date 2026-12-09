// Sampling: a tracing backend rarely keeps every trace. This widget samples the 250 teaching
// checkouts three ways and counts, for real, how many of the 15 crashes survive and whether the
// comparison from "Ask the traces" can still single out the payment method.
import { useState } from "preact/hooks"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { mulberry32 } from "../08/strategies.ts"
import { traces, type Trace } from "./traces.ts"

type Mode = "all" | "head10" | "head100" | "tail"
const modes: ReadonlyArray<{ id: Mode; label: string; how: string }> = [
  { id: "all", label: "Keep every trace", how: "every checkout is stored" },
  { id: "head10", label: "Keep 1 in 10", how: "decided at random when the checkout starts, before anyone knows how it ends" },
  { id: "head100", label: "Keep 1 in 100", how: "the same, at a tenth of the rate" },
  { id: "tail", label: "Keep every error, plus 1 in 10 of the rest", how: "decided when the checkout ends, so failed ones are always kept" },
]

const SEED = 10
const crashed = (t: Trace) => Number(t.fields["http.response.status_code"]) >= 500

function keep(mode: Mode): ReadonlyArray<Trace> {
  const random = mulberry32(SEED)
  return traces().filter((t) => {
    const r = random()
    if (mode === "all") return true
    if (mode === "head10") return r < 0.1
    if (mode === "head100") return r < 0.01
    return crashed(t) || Number(t.fields["http.response.status_code"]) >= 400 || r < 0.1
  })
}

/** How far the crashed checkouts' payment methods are from the rest's: half the sum of the gaps. */
function paymentGap(kept: ReadonlyArray<Trace>): number | undefined {
  const inside = kept.filter(crashed)
  const outside = kept.filter((t) => !crashed(t))
  if (inside.length === 0 || outside.length === 0) return undefined
  const values = new Set(kept.map((t) => String(t.fields["payment.method"])))
  let sum = 0
  for (const v of values) {
    const a = inside.filter((t) => String(t.fields["payment.method"]) === v).length / inside.length
    const b = outside.filter((t) => String(t.fields["payment.method"]) === v).length / outside.length
    sum += Math.abs(a - b)
  }
  return sum / 2
}

export default function SampleTraces() {
  const [shown, setShown] = useState(false)
  const [mode, setMode] = useState<Mode>("head10")
  const total = traces().filter(crashed).length
  const rows = modes.map((m) => {
    const kept = keep(m.id)
    return { ...m, kept: kept.length, crashes: kept.filter(crashed).length, gap: paymentGap(kept) }
  })
  const head10 = rows.find((r) => r.id === "head10")
  const row = rows.find((r) => r.id === mode)
  if (!shown) {
    return <PredictButton prompt={`The backend keeps 1 in 10 checkouts at random, chosen when each checkout starts. Of today's ${total} crashes, how many would you still have to compare?`} label="Sample the traces" onReveal={() => setShown(true)} />
  }
  return (
    <div class="smp card">
      <p class="smp-answer"><strong>{head10?.crashes} of the {total}.</strong> Keeping 1 in 10 at random kept {head10?.kept} of the 250 checkouts, and only {head10?.crashes} of them were crashes: too few to say what the crashes share. Sampling chosen when a checkout ends can keep every error instead.</p>
      <div class="code-controls" role="group" aria-label="How to sample">
        {rows.map((r) => (
          <button key={r.id} type="button" class="btn btn-sm" aria-pressed={mode === r.id} onClick={() => setMode(r.id)}>{r.label}</button>
        ))}
      </div>
      {row && (
        <p class="smp-row" aria-live="polite">
          <strong>{row.label}</strong> ({row.how}): {row.kept} of 250 checkouts kept, {row.crashes} of the {total} crashes.{" "}
          {row.gap === undefined
            ? "No crash was kept, so there is nothing to compare."
            : `Comparing the kept crashes with the other kept checkouts, payment.method differs ${Math.round(row.gap * 100)}%${row.crashes < 5 ? `, but from only ${row.crashes} ${row.crashes === 1 ? "crash" : "crashes"}` : ""}.`}
        </p>
      )}
    </div>
  )
}
