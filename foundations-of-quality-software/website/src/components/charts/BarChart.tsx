// Horizontal bars, on a linear or a log scale. Built in HTML so the labels keep their size on a
// phone and on a projector. Each bar is labelled at its end; the axis gives the scale.
import { decades, linear, log, type Series } from "./scale.ts"

export interface Bar {
  readonly label: string
  readonly value: number
  readonly series?: Series
  /** Text at the bar's end. Defaults to the value. */
  readonly valueLabel?: string
}

export interface BarChartProps {
  bars: ReadonlyArray<Bar>
  /** Use a log scale. Every value must be above zero. */
  log?: boolean
  domain?: readonly [number, number]
  /** Tick values. On a log scale, powers of ten by default. */
  ticks?: ReadonlyArray<number>
  /** Appended to tick labels, such as " s". */
  unit?: string
  /** For screen readers: what the bars measure. */
  label: string
}

const tickText = (n: number, unit: string) =>
  `${n >= 1e9 ? `${n / 1e9}B` : n >= 1e6 ? `${n / 1e6}M` : n >= 1000 ? `${n / 1000}k` : n}${unit}`

export default function BarChart({ bars, log: isLog = false, domain, ticks, unit = "", label }: BarChartProps) {
  const max = Math.max(...bars.map((b) => b.value))
  const dom: readonly [number, number] = domain ?? (isLog ? [Math.min(...bars.map((b) => b.value)) / 2, max * 1.5] : [0, max * 1.1])
  const scale = isLog ? log(dom) : linear(dom)
  const tickValues = ticks ?? (isLog ? decades(dom) : [dom[0], (dom[0] + dom[1]) / 2, dom[1]])
  // The longest value label, in characters: the track leaves that much room after the longest bar,
  // so a label such as "2,233 (91%)" never runs past the chart on a phone.
  const valueChars = Math.max(...bars.map((b) => String(b.valueLabel ?? b.value).length))
  return (
    <div class="bars" role="group" aria-label={label} style={{ "--value-ch": String(valueChars) } as Record<string, string>}>
      <div class="bars-grid" aria-hidden="true">
        {tickValues.map((t) => (
          <span key={t} style={{ left: `${scale(t)}%` }} />
        ))}
      </div>
      {bars.map((b) => (
        <div key={b.label} class="bar-row">
          <span class="bar-label">{b.label}</span>
          <span class="bar-track">
            <span class={`bar-fill series-${b.series ?? "neutral"}`} style={{ width: `${Math.max(0.6, scale(b.value))}%` }} />
            <span class="bar-value" style={{ left: `${Math.max(0.6, scale(b.value))}%` }}>
              {b.valueLabel ?? b.value}
            </span>
          </span>
        </div>
      ))}
      <div class="bar-row bar-axis" aria-hidden="true">
        <span class="bar-label">{isLog ? "log scale" : ""}</span>
        <span class="bar-track">
          {tickValues.map((t) => (
            <span key={t} class="bar-tick" style={{ left: `${scale(t)}%` }}>
              {tickText(t, unit)}
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}
