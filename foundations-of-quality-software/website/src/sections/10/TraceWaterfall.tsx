// One checkout trace as a waterfall: each span a timed bar, children under their parent. Click a
// span to see its attributes, status and events. With `domainSwitch`, the shop's own attributes
// can be switched off, to show what the same trace answers without them.
import { useState } from "preact/hooks"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { exampleTrace, isDomain, type Span, type Value } from "./traces.ts"

export interface TraceWaterfallProps {
  /** Offer the domain-attributes switch, with three questions the trace should answer. */
  domainSwitch?: boolean
}

/** Three questions. A `key` of "timing" is answered by the spans' timings alone; the others need
 *  that attribute on some span. */
const questions = [
  { text: "Which step took the longest?", key: "timing" },
  { text: "Which coupon was used?", key: "cart.coupon" },
  { text: "How did they pay?", key: "payment.method" },
] as const

const key = (s: Span, name: string) => name === "timing" || name in s.attributes

const show = (v: Value) => (typeof v === "string" ? `"${v}"` : String(v))

export default function TraceWaterfall({ domainSwitch = false }: TraceWaterfallProps) {
  const trace = exampleTrace()
  const [selected, setSelected] = useState(trace.spans[0]!.id)
  const [domain, setDomain] = useState(!domainSwitch)
  const [predicted, setPredicted] = useState(!domainSwitch)
  const total = trace.spans[0]!.duration
  const span = trace.spans.find((s) => s.id === selected) ?? trace.spans[0]!
  const visible = (s: Span) => Object.entries(s.attributes).filter(([k]) => domain || !isDomain(k))
  const answered = (name: string) => predicted && trace.spans.some((s) => key(s, name) && (domain || name === "timing" || !isDomain(name)))
  // The result for the guess, computed from the trace: how many of the questions each view answers.
  const answeredBy = (withDomain: boolean) =>
    questions.filter((q) => trace.spans.some((s) => key(s, q.key) && (withDomain || q.key === "timing" || !isDomain(q.key)))).length
  const slowest = trace.spans.slice(1).reduce((a, b) => (b.duration > a.duration ? b : a), trace.spans[1] ?? trace.spans[0]!)
  const httpOnly = answeredBy(false)
  const withShop = answeredBy(true)
  const ticks = [0, 50, 100, 150].filter((t) => t <= total)

  return (
    <div class={`tw ${domainSwitch ? "tw-contrast" : ""}`}>
      {domainSwitch && (
        <div class="tw-controls">
          {predicted ? (
            <label class="tw-switch">
              <button type="button" class={`switch switch-lg ${domain ? "is-on" : ""}`} role="switch" aria-checked={domain} onClick={() => setDomain(!domain)}>
                <i />
              </button>
              <span>The shop's own attributes {domain ? "on" : "off"}</span>
            </label>
          ) : (
            <PredictButton prompt="With only timings and HTTP fields, which of the three questions can this trace answer?" label="Switch the shop's attributes on" onReveal={() => { setPredicted(true); setDomain(true) }} />
          )}
          <ul class="tw-questions">
            {questions.map((q) => {
              const ok = answered(q.key)
              return (
                <li key={q.key} class={ok ? "is-ok" : ""}>
                  <span class="tw-q-mark" aria-hidden="true">{ok ? "✓" : "?"}</span>
                  <span>{q.text}</span>
                  <span class="visually-hidden">{ok ? "answered" : predicted ? "not answered" : "not checked yet"}</span>
                </li>
              )
            })}
          </ul>
          {predicted && (
            <p class="tw-answer" aria-live="polite">
              <strong>
                {httpOnly === 0 ? "None of the three questions can be answered" : `${httpOnly} of the three questions can be answered`} with only timings and HTTP fields.
              </strong>{" "}
              The timings alone say which step took longest ({slowest.name}, {slowest.duration} ms), but no timing or HTTP field records the coupon or the payment method. With the shop's own attributes on, the same trace answers {withShop === questions.length ? "all three" : `${withShop} of the three`}. Switch them off again to compare.
            </p>
          )}
        </div>
      )}
      <div class="tw-grid">
        <div class="tw-chart card" role="group" aria-label={`Trace ${trace.id}, ${trace.spans.length} spans, ${total} ms`}>
          <div class="tw-head">
            <span>Span</span>
            <span class="tw-axis" aria-hidden="true">
              {ticks.map((t) => (
                <span key={t} style={{ left: `${(t / total) * 100}%` }}>{t} ms</span>
              ))}
            </span>
          </div>
          {trace.spans.map((s) => {
            const depth = s.parent === null ? 0 : 1
            return (
              <button
                key={s.id}
                type="button"
                class={`tw-row ${s.id === selected ? "is-selected" : ""}`}
                aria-pressed={s.id === selected}
                onClick={() => setSelected(s.id)}
              >
                <span class="tw-name" style={{ paddingLeft: `${depth * 1.1}rem` }}>
                  {depth > 0 && <span class="tw-elbow" aria-hidden="true" />}
                  {s.name}
                </span>
                <span class="tw-track">
                  <span class={`tw-bar tw-${s.kind} ${s.status === "error" ? "tw-error" : ""}`} style={{ left: `${(s.start / total) * 100}%`, width: `${Math.max(0.8, (s.duration / total) * 100)}%` }} />
                  {s.start / total < 0.2 && (s.start + s.duration) / total >= 0.8 ? (
                    <span class="tw-ms tw-ms-inside" style={{ left: `${(s.start / total) * 100}%` }}>{s.duration} ms</span>
                  ) : (s.start + s.duration) / total < 0.8 ? (
                    <span class="tw-ms" style={{ left: `${((s.start + s.duration) / total) * 100}%` }}>{s.duration} ms</span>
                  ) : (
                    <span class="tw-ms tw-ms-before" style={{ right: `${100 - (s.start / total) * 100}%` }}>{s.duration} ms</span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
        <div class="tw-detail card" aria-live="polite">
          <p class="eyebrow">Span</p>
          <h3 class="tw-title"><code>{span.name}</code></h3>
          <dl class="tw-meta">
            <div><dt>Kind</dt><dd>{span.kind}</dd></div>
            <div><dt>Duration</dt><dd>{span.duration} ms</dd></div>
            <div><dt>Status</dt><dd>{span.status}</dd></div>
            <div><dt>Parent</dt><dd>{span.parent === null ? "none, this is the root" : trace.spans.find((x) => x.id === span.parent)?.name}</dd></div>
          </dl>
          <p class="tw-sub">Attributes</p>
          {visible(span).length === 0 ? (
            <p class="tw-empty">None. Only the name and the timing.</p>
          ) : (
            <table class="tw-attrs">
              <tbody>
                {visible(span).map(([k, v]) => (
                  <tr key={k}>
                    <th scope="row"><span class="tw-key"><code>{k}</code>{!isDomain(k) && <span class="tw-std" title="An OpenTelemetry name">OTel</span>}</span></th>
                    <td><code>{show(v)}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p class="tw-sub">Events</p>
          {span.events.length === 0 ? (
            <p class="tw-empty">None on this span.</p>
          ) : (
            span.events.map((e) => <p key={e.name}><code>{e.name}</code> at {e.at} ms</p>)
          )}
        </div>
      </div>
    </div>
  )
}
