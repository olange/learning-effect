// Generate a record with Effect's own generator, in the browser. The schema is
// src/snippets/05/order.ts; Arbitrary.schema derives the generator from it. Each click uses the next
// seed, so the same seed always gives the same order.
import { Arbitrary, Effect } from "effect"
import { Fragment } from "preact"
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { orders, type Order } from "../../snippets/05/order.ts"

const KEY_NAMES = new Set(["__proto__", "constructor", "toString", "prototype", "hasOwnProperty"])
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/
const EMOJI = /\p{Extended_Pictographic}/u

/** What each corner-case label means. Only the labels that occur in a sample are shown. */
const LEGEND: ReadonlyArray<{ readonly label: string; readonly html: string }> = [
  { label: "empty string", html: "a string with no characters" },
  { label: "empty array", html: "an order with no lines" },
  { label: "object key name", html: "a string such as <code>__proto__</code>, <code>constructor</code> or <code>toString</code>, which can break code that uses a plain object as a map" },
  { label: "huge number", html: "a number whose size is above 10<sup>15</sup>" },
  { label: "not finite", html: "<code>NaN</code>, <code>Infinity</code> or <code>-Infinity</code>" },
  { label: "-0", html: "negative zero, which <code>===</code> treats as equal to 0" },
  { label: "lone surrogate", html: "half of an emoji's UTF-16 pair, on its own" },
  { label: "NUL character", html: "a string containing the character with code 0" },
  { label: "only whitespace", html: "a string of spaces, tabs or newlines and nothing else" },
  { label: "emoji", html: "a string containing an emoji" },
  { label: "same sku twice", html: "two lines of one order with the same sku" },
  { label: "negative quantity", html: "a line whose quantity is below 0" },
]

/** The corner a value sits in, if any. */
function corner(value: string | number): string | null {
  if (typeof value === "number") {
    if (Object.is(value, -0)) return "-0"
    if (!Number.isFinite(value)) return "not finite"
    if (Math.abs(value) > 1e15) return "huge number"
    return null
  }
  if (value === "") return "empty string"
  if (value.includes("\u0000")) return "NUL character"
  if (LONE.test(value)) return "lone surrogate"
  if (/^\s+$/.test(value)) return "only whitespace"
  if (EMOJI.test(value)) return "emoji"
  if (KEY_NAMES.has(value)) return "object key name"
  return null
}

interface Row {
  readonly indent: number
  readonly text: string
  readonly corner: string | null
}

const leaf = (indent: number, key: string, value: string | number, extra: string | null = null): Row => ({
  indent,
  text: `${key}: ${typeof value === "number" && Object.is(value, -0) ? "-0" : JSON.stringify(value)}`,
  corner: extra ?? corner(value),
})

function rows(order: Order, limit = 6): Array<Row> {
  const out: Array<Row> = [leaf(1, "customer", order.customer)]
  const s = order.status
  if (s._tag === "Draft") out.push({ indent: 1, text: `status: { _tag: "Draft" }`, corner: null })
  else {
    out.push({ indent: 1, text: `status: { _tag: "${s._tag}" }`, corner: null })
    out.push(s._tag === "Paid" ? leaf(2, "amount", s.amount) : leaf(2, "tracking", s.tracking))
  }
  const skus = order.lines.map((l) => l.sku)
  out.push({ indent: 1, text: `lines: ${order.lines.length === 0 ? "[]" : `[${order.lines.length}]`}`, corner: order.lines.length === 0 ? "empty array" : null })
  for (const l of order.lines.slice(0, limit)) {
    const dup = skus.filter((x) => x === l.sku).length > 1 ? "same sku twice" : null
    out.push(leaf(2, "sku", l.sku, corner(l.sku) ?? dup))
    out.push(leaf(3, "quantity", l.quantity, l.quantity < 0 ? "negative quantity" : null))
    out.push(leaf(3, "note", l.note))
  }
  if (order.lines.length > limit) out.push({ indent: 2, text: `… ${order.lines.length - limit} more lines`, corner: null })
  return out
}

function corners(order: Order): Array<string> {
  return rows(order, Infinity).map((r) => r.corner).filter((c): c is string => c !== null)
}

interface Summary {
  readonly count: number
  readonly status: Record<string, number>
  readonly lengths: ReadonlyArray<{ label: string; n: number }>
  readonly corners: ReadonlyArray<{ label: string; n: number }>
}

function summarise(all: ReadonlyArray<Order>): Summary {
  const status: Record<string, number> = { Draft: 0, Paid: 0, Shipped: 0 }
  const buckets = [
    { label: "0", lo: 0, hi: 0, n: 0 },
    { label: "1–2", lo: 1, hi: 2, n: 0 },
    { label: "3–5", lo: 3, hi: 5, n: 0 },
    { label: "6–10", lo: 6, hi: 10, n: 0 },
    { label: "11+", lo: 11, hi: Infinity, n: 0 },
  ]
  const found = new Map<string, number>()
  for (const o of all) {
    status[o.status._tag] = (status[o.status._tag] ?? 0) + 1
    const b = buckets.find((x) => o.lines.length >= x.lo && o.lines.length <= x.hi)
    if (b) b.n++
    for (const c of new Set(corners(o))) found.set(c, (found.get(c) ?? 0) + 1)
  }
  return {
    count: all.length,
    status,
    lengths: buckets.map(({ label, n }) => ({ label, n })),
    corners: [...found].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n),
  }
}

/** Orders with no lines, if every length from 0 to size were equally likely. */
const uniform = (size: number) => Math.round(1000 / (size + 1))
const empty = (s: Summary) => s.lengths.find((b) => b.label === "0")?.n ?? 0
const ratio = (seen: number, expected: number) => (expected > 0 ? `about ${(seen / expected).toFixed(1)} times as many.` : "")

const verdict = (seen: number, expected: number) =>
  seen >= 1.5 * expected
    ? "The generator picks the empty array, an edge case, far more often than an even choice would."
    : seen > expected
      ? "The generator picks the empty array, an edge case, somewhat more often than an even choice would."
      : "At this size the empty array comes up no more often than an even choice would."

const sample = (seed: number, size: number, count: number) => Effect.runPromise(Arbitrary.sampleEffect(orders, { seed, size, count }))

export default function GenerateRecord({ schemaHtml }: { schemaHtml: string }) {
  const [seed, setSeed] = useState(0)
  const [size, setSize] = useState(10)
  const [order, setOrder] = useState<{ value: Order; seed: number; size: number } | null>(null)
  const [summary, setSummary] = useState<{ s: Summary; seed: number; size: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const generate = async () => {
    const next = seed + 1
    const [value] = await sample(next, size, 1)
    setSeed(next)
    if (value) setOrder({ value, seed: next, size })
  }
  const thousand = async () => {
    setBusy(true)
    const all = await sample(seed + 1000, size, 1000)
    setSummary({ s: summarise(all), seed: seed + 1000, size })
    setBusy(false)
  }
  const maxBar = (xs: ReadonlyArray<number>) => Math.max(1, ...xs)

  return (
    <div class="gen">
      <div class="gen-cols">
        <div class="code gen-schema">
          <div class="code-head"><span class="code-file">order.ts</span></div>
          <div class="code-body" dangerouslySetInnerHTML={{ __html: schemaHtml }} />
        </div>
        <div class="gen-right">
          <div class="slider">
            <label class="slider-label" for="gen-size">Input complexity (size)</label>
            <input id="gen-size" type="range" min={1} max={40} value={size} onInput={(e) => setSize(Number(e.currentTarget.value))} />
            <span class="slider-value">{size}</span>
          </div>
          <div class="gen-buttons">
            <button type="button" class="btn btn-primary" onClick={() => void generate()}>
              <Icon name="bolt" /> Generate
            </button>
          </div>
          <div class="gen-value" aria-live="polite">
            {order === null ? (
              <p class="gen-empty">Press Generate.</p>
            ) : (
              <>
                <p class="gen-seed">seed {order.seed}, size {order.size}</p>
                <pre>
                  {rows(order.value).map((r, i) => (
                    <span key={i} class={`gen-row ${r.corner ? "is-corner" : ""}`} style={{ paddingLeft: `${r.indent * 1.2}ch` }}>
                      <span class="gen-text">{r.text}</span>
                      {r.corner && <span class="gen-tag">{r.corner}</span>}
                    </span>
                  ))}
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
      <div class="gen-many">
        {summary === null || summary.size !== size ? (
          <PredictButton key={size} prompt={`Of 1,000 orders at size ${size}, how many have no lines at all? If every length from 0 to ${size} were equally likely, about ${uniform(size)} would. Higher or lower, and by how much?`} label={busy ? "Generating…" : "Generate 1,000"} onReveal={() => void thousand()} done={busy} />
        ) : (
          <div class="gen-hists">
            <p class="gen-answer">
              <strong>{empty(summary.s)} of 1,000 orders had no lines at all</strong>, against about {uniform(summary.size)} if every length from 0 to {summary.size} were equally likely: {ratio(empty(summary.s), uniform(summary.size))} {verdict(empty(summary.s), uniform(summary.size))}
            </p>
            <div>
              <p class="gen-h">Status</p>
              {Object.entries(summary.s.status).map(([k, n]) => (
                <div key={k} class="gen-bar"><span class="gen-bl">{k}</span><span class="gen-track"><i style={{ width: `${(n / summary.s.count) * 100}%` }} /></span><span class="gen-n">{n}</span></div>
              ))}
            </div>
            <div>
              <p class="gen-h">Number of lines</p>
              {summary.s.lengths.map((b) => (
                <div key={b.label} class="gen-bar"><span class="gen-bl">{b.label}</span><span class="gen-track"><i style={{ width: `${(b.n / maxBar(summary.s.lengths.map((x) => x.n))) * 100}%` }} /></span><span class="gen-n">{b.n}</span></div>
              ))}
            </div>
            <div>
              <p class="gen-h">Orders with a corner case</p>
              {summary.s.corners.map((c) => (
                <div key={c.label} class="gen-bar"><span class="gen-bl">{c.label}</span><span class="gen-track"><i class="is-accent" style={{ width: `${(c.n / summary.s.count) * 100}%` }} /></span><span class="gen-n">{c.n}</span></div>
              ))}
            </div>
            <dl class="gen-legend">
              {LEGEND.filter((l) => summary.s.corners.some((c) => c.label === l.label)).map((l) => (
                <Fragment key={l.label}>
                  <dt>{l.label}</dt>
                  <dd dangerouslySetInnerHTML={{ __html: l.html }} />
                </Fragment>
              ))}
            </dl>
            <p class="gen-note">1,000 orders from seed {summary.seed}, size {summary.size}. Each bar counts orders: an order with several corner cases counts once in each. {summary.size <= 10 ? "The 11+ row stays at 0 while size is 10 or less, because the size caps the number of lines; raise the slider above 10 to fill it. " : ""}Move the size slider to generate again.</p>
          </div>
        )}
      </div>
    </div>
  )
}
