// One dot per run. Repeated values stack, so four reviews of 4, 3, 3, 4 show as two pairs. A check
// that gives the same answer every run is drawn once, as a ring, with its label.
import { linear, type Series } from "./scale.ts"

export interface DotRow {
  readonly label: string
  readonly dots: ReadonlyArray<number>
  readonly series?: Series
  /** A value the check gives every time, drawn as a ring with this label. */
  readonly check?: { readonly value: number; readonly label: string }
  /** The row's scale, such as [0, 5] for five planted bugs. */
  readonly domain: readonly [number, number]
  /** Text after the dots, such as "4, 3, 3, 4 of 5". */
  readonly summary?: string
  /** What one dot is, for its tooltip, in the attendee's words: "Review" by default. */
  readonly dotLabel?: string
}

export interface DotPlotProps {
  rows: ReadonlyArray<DotRow>
  label: string
}

export default function DotPlot({ rows, label }: DotPlotProps) {
  return (
    <div class="dots" role="group" aria-label={label}>
      {rows.map((row) => {
        const scale = linear(row.domain)
        const seen = new Map<number, number>()
        const ticks = Array.from({ length: row.domain[1] - row.domain[0] + 1 }, (_, i) => row.domain[0] + i)
        const sparse = ticks.length > 11
        return (
          <div key={row.label} class="dot-row">
            <div class="dot-label">
              <span>{row.label}</span>
              {row.summary && <span class="dot-summary">{row.summary}</span>}
            </div>
            <div class="dot-track">
              <span class="dot-line" aria-hidden="true" />
              {ticks.map((t) => (!sparse || t % 5 === 0 ? (
                <span key={t} class="dot-tick" style={{ left: `${scale(t)}%` }} aria-hidden="true">{t}</span>
              ) : null))}
              {row.check && (
                <span class="dot-check" style={{ left: `${scale(row.check.value)}%` }}>
                  <i aria-hidden="true" />
                  <span class="dot-check-label">{row.check.label}</span>
                </span>
              )}
              {row.dots.map((d, i) => {
                const level = seen.get(d) ?? 0
                seen.set(d, level + 1)
                return (
                  <span
                    key={i}
                    class={`dot series-${row.series ?? "reader"}`}
                    style={{ left: `${scale(d)}%`, transform: `translate(-50%, ${-50 - level * 115}%)` }}
                    title={`${row.dotLabel ?? "Review"} ${i + 1}: ${d}`}
                  />
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
