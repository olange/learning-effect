// How many orders n requests of k steps can run in. Computed in the browser with the function
// shown beside it, (nk)! / (k!)^n, in BigInt so nothing rounds.
import { useState } from "preact/hooks"
import BarChart from "../../components/charts/BarChart.tsx"
import ChartFrame from "../../components/charts/ChartFrame.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { interleavings } from "../../snippets/08/interleavings.ts"

const ROWS: ReadonlyArray<readonly [number, number]> = [
  [2, 3],
  [2, 5],
  [3, 3],
  [3, 5],
  [4, 5],
]

/** "2.4 × 10^66" for a number too long to read. */
const power = (n: bigint): string => {
  const digits = n.toString()
  return `${digits[0]}.${digits[1] ?? "0"} × 10^${digits.length - 1}`
}

const words = (n: bigint): string => {
  if (n >= 10n ** 21n) return `about ${power(n)}`
  const units: ReadonlyArray<readonly [bigint, string]> = [
    [10n ** 18n, "quintillion"],
    [10n ** 15n, "quadrillion"],
    [10n ** 12n, "trillion"],
    [10n ** 9n, "billion"],
    [10n ** 6n, "million"],
  ]
  for (const [size, word] of units) {
    if (n >= size) return `about ${(Number((n * 10n) / size) / 10).toLocaleString("en-US")} ${word}`
  }
  return n.toLocaleString("en-US")
}

/** At one order checked per millisecond. */
const duration = (n: bigint): string => {
  const yearsBig = n / (1000n * 86400n * 365n)
  if (yearsBig >= 10n ** 21n) return `about ${power(yearsBig)} years`
  const days = Number(n) / 1000 / 86400
  if (days >= 365 * 2) return `${Math.round(days / 365).toLocaleString("en-US")} years`
  if (days >= 2) return `${Math.round(days)} days`
  const seconds = Number(n) / 1000
  return seconds >= 120 ? `${Math.round(seconds / 60)} minutes` : `${seconds.toLocaleString("en-US", { maximumFractionDigits: 2 })} seconds`
}

export default function Interleavings() {
  const [shown, setShown] = useState(false)
  const [n, setN] = useState(2)
  const [k, setK] = useState(3)
  const count = interleavings(n, k)
  return (
    <div class="il">
      {!shown ? (
        <PredictButton prompt="Two requests of three steps can interleave in 20 orders. How many for four requests of five steps?" label="Show the counts" onReveal={() => setShown(true)} />
      ) : (
        <>
          <p class="il-answer"><strong>Four requests of five steps can interleave in {interleavings(4, 5).toLocaleString("en-US")} orders:</strong> running each order once, at one order a millisecond, would take {duration(interleavings(4, 5))}.</p>
          <ChartFrame kind="computed" title="Orders in which the steps can interleave" formula="(n·k)! / (k!)^n, for n requests of k steps each">
            <BarChart
              label="Number of interleavings"
              log
              domain={[1, 1e11]}
              ticks={[1, 1e3, 1e6, 1e9]}
              bars={ROWS.map(([rn, rk]) => {
                const c = interleavings(rn, rk)
                return {
                  label: `${rn} requests × ${rk} steps`,
                  value: Number(c),
                  series: rn === 4 ? ("accent" as const) : ("neutral" as const),
                  valueLabel: c.toLocaleString("en-US"),
                }
              })}
            />
          </ChartFrame>
          <div class="il-try card">
            <label class="slider">
              <span class="slider-label">Requests</span>
              <input type="range" min={2} max={8} value={n} onInput={(e) => setN(Number(e.currentTarget.value))} />
              <output class="slider-value">{n}</output>
            </label>
            <label class="slider">
              <span class="slider-label">Steps each</span>
              <input type="range" min={1} max={10} value={k} onInput={(e) => setK(Number(e.currentTarget.value))} />
              <output class="slider-value">{k}</output>
            </label>
            <p class="il-big" aria-live="polite">{count >= 10n ** 21n ? `about ${power(count)}` : count.toLocaleString("en-US")}</p>
            <p class="il-sub">
              {count >= 10n ** 6n ? `${words(count)} orders. ` : "orders. "}
              Running each order once, at one order a millisecond, would take {duration(count)}.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
