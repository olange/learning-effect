// The frame every chart sits in. It says what kind of number the chart shows:
//   measured     — from a trial or a timing, with a link to where it is recorded;
//   computed     — worked out from measured numbers or a formula, which it states;
//   illustrative — made up to show a shape, with its assumptions stated.
import type { ComponentChildren } from "preact"

export type Provenance = "measured" | "computed" | "illustrative"

export interface ChartSource {
  readonly label: string
  readonly href: string
}

export interface ChartFrameProps {
  kind: Provenance
  title: string
  /** Required for measured charts. */
  sources?: ReadonlyArray<ChartSource>
  /** Required for computed charts. */
  formula?: string
  /** Assumptions, required for illustrative charts. Or a short note on sample size. */
  note?: string
  children?: ComponentChildren
}

const LABEL: Record<Provenance, string> = { measured: "Measured", computed: "Computed", illustrative: "Illustrative" }

export default function ChartFrame({ kind, title, sources = [], formula, note, children }: ChartFrameProps) {
  return (
    <figure class="chart">
      <figcaption class="chart-head">
        <span class={`prov prov-${kind}`}>{LABEL[kind]}</span>
        <span class="chart-title">{title}</span>
      </figcaption>
      <div class="chart-plot">{children}</div>
      {(sources.length > 0 || formula || note) && (
        <footer class="chart-foot">
          {formula && (
            <p>
              Formula: <code>{formula}</code>
            </p>
          )}
          {note && <p>{note}</p>}
          {sources.length > 0 && (
            <p>
              Source:{" "}
              {sources.map((s, i) => (
                <>
                  {i > 0 && "; "}
                  <a href={s.href}>{s.label}</a>
                </>
              ))}
            </p>
          )}
        </footer>
      )}
    </figure>
  )
}
