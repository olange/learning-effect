// Lines over a shared x axis, with an optional shaded gap between two of them. Paths are SVG;
// the labels are HTML on top, so they keep their size at any width.
import { linear } from "./scale.ts"

export interface Line {
  readonly id: string
  readonly label: string
  readonly points: ReadonlyArray<readonly [number, number]>
  /** A CSS colour, usually var(--reader) or var(--check). */
  readonly color: string
}

export interface LineChartProps {
  lines: ReadonlyArray<Line>
  x: { readonly domain: readonly [number, number]; readonly ticks: ReadonlyArray<number>; readonly format?: (n: number) => string }
  y: { readonly domain: readonly [number, number]; readonly ticks: ReadonlyArray<number>; readonly format?: (n: number) => string }
  /** Shade between two lines, by id, with a label at the right edge. */
  gap?: { readonly between: readonly [string, string]; readonly label: string }
  label: string
}

export default function LineChart({ lines, x, y, gap, label }: LineChartProps) {
  const sx = linear(x.domain)
  const sy = (v: number) => 100 - linear(y.domain)(v)
  const path = (pts: ReadonlyArray<readonly [number, number]>) => pts.map(([a, b], i) => `${i === 0 ? "M" : "L"}${sx(a)},${sy(b)}`).join(" ")
  const fx = x.format ?? String
  const fy = y.format ?? String
  const upper = gap ? lines.find((l) => l.id === gap.between[0]) : undefined
  const lower = gap ? lines.find((l) => l.id === gap.between[1]) : undefined
  const area = upper && lower ? `${path(upper.points)} ${[...lower.points].reverse().map(([a, b]) => `L${sx(a)},${sy(b)}`).join(" ")} Z` : undefined
  const lastUpper = upper?.points.at(-1)
  const lastLower = lower?.points.at(-1)
  return (
    <div class="linechart" role="img" aria-label={label}>
      <div class="lc-plot">
        {y.ticks.map((t) => (
          <span key={`y${t}`} class="lc-ygrid" style={{ top: `${sy(t)}%` }}>
            <span class="lc-ytick">{fy(t)}</span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {area && <path d={area} class="lc-gap" />}
          {lines.map((l) => (
            <path key={l.id} d={path(l.points)} fill="none" stroke={l.color} stroke-width={2.5} vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" />
          ))}
        </svg>
        {lines.map((l) => {
          const last = l.points.at(-1)
          return last ? (
            <span key={l.id} class="lc-end" style={{ left: `${sx(last[0])}%`, top: `${sy(last[1])}%`, background: l.color }} />
          ) : null
        })}
        {lines.map((l) => {
          const last = l.points.at(-1)
          return last ? (
            <span key={`${l.id}-label`} class="lc-label" style={{ top: `${sy(last[1])}%` }}>
              <i style={{ background: l.color }} />
              {l.label}
            </span>
          ) : null
        })}
        {gap && lastUpper && lastLower && (
          <span class="lc-gap-label" style={{ top: `${(sy(lastUpper[1]) + sy(lastLower[1])) / 2}%` }}>{gap.label}</span>
        )}
      </div>
      <div class="lc-xaxis" aria-hidden="true">
        {x.ticks.map((t) => (
          <span key={`x${t}`} style={{ left: `${sx(t)}%` }}>{fx(t)}</span>
        ))}
      </div>
    </div>
  )
}
