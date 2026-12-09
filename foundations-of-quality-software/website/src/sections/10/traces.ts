// A teaching dataset of checkout traces, made by a seeded generator so every page load, and the
// build, sees the same 250 traces. It is invented for the site: a small web shop's checkout,
// not the exercise's program. Attribute names follow OpenTelemetry's semantic conventions where
// one exists (http.*, error.type, service.version, exception.*); the rest are the shop's own.

export type Value = string | number | boolean

export interface SpanEvent {
  readonly name: string
  /** Milliseconds from the start of the trace. */
  readonly at: number
  readonly attributes: Readonly<Record<string, Value>>
}

export interface Span {
  readonly id: string
  readonly parent: string | null
  readonly name: string
  readonly kind: "server" | "internal" | "client"
  /** Milliseconds from the start of the trace. */
  readonly start: number
  readonly duration: number
  /** OpenTelemetry's span status. A server span stays unset on a 4xx. */
  readonly status: "unset" | "error"
  readonly attributes: Readonly<Record<string, Value>>
  readonly events: ReadonlyArray<SpanEvent>
}

export interface Trace {
  readonly id: string
  /** "13:42", the time of day the checkout started. */
  readonly time: string
  readonly minute: number
  readonly spans: ReadonlyArray<Span>
  /** The root span's attributes, plus the error.type of whichever step failed, for querying. */
  readonly fields: Readonly<Record<string, Value>>
}

/** Names OpenTelemetry defines. Everything else on a span is the shop's own. */
export const standardNames: ReadonlySet<string> = new Set([
  "http.request.method",
  "http.route",
  "http.response.status_code",
  "error.type",
  "service.version",
  "exception.type",
  "exception.message",
])

export const isDomain = (key: string): boolean => !standardNames.has(key)

// Mulberry32: a small, well-known seeded PRNG.
function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const SEED = 4242
export const COUNT = 250
/** The minute of the day the new release starts taking half the traffic (13:00). */
export const RELEASE_MINUTE = 13 * 60

const pick = <T>(rand: () => number, weighted: ReadonlyArray<readonly [T, number]>): T => {
  const total = weighted.reduce((s, [, w]) => s + w, 0)
  let r = rand() * total
  for (const [v, w] of weighted) {
    r -= w
    if (r < 0) return v
  }
  return weighted[weighted.length - 1]![0]
}
const between = (rand: () => number, lo: number, hi: number) => Math.round(lo + rand() * (hi - lo))
const clock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`

function makeTrace(rand: () => number, n: number): Trace {
  const traceId = `c${String(n + 1).padStart(3, "0")}`
  // Checkouts spread from 12:00 to 15:00.
  const minute = 12 * 60 + Math.min(179, Math.floor((n / COUNT) * 180 + rand() * 2))
  const version = minute >= RELEASE_MINUTE && rand() < 0.5 ? "2.4.1" : "2.4.0"
  const method = pick(rand, [["card", 62], ["wallet", 20], ["gift_card", 18]] as const)
  const country = pick(rand, [["IT", 30], ["DE", 20], ["FR", 18], ["ES", 12], ["NL", 10], ["PL", 10]] as const)
  const coupon = rand() < 0.25 ? pick(rand, [["SPRING10", 1], ["FREESHIP", 1], ["WELCOME5", 1]] as const) : "none"
  const items = between(rand, 1, 6)
  const total = items * between(rand, 900, 3900)
  const user = `u-${between(rand, 1000, 9999)}`
  const warehouse = pick(rand, [["milan", 1], ["lyon", 1]] as const)

  // What happens, decided up front so the random stream does not depend on the order of spans.
  const couponExpired = coupon === "WELCOME5" && rand() < 0.45
  const outOfStock = rand() < 0.04
  const declined = method === "card" && rand() < 0.1
  const broken = version === "2.4.1" && method === "gift_card"

  const spans: Span[] = []
  let t = between(rand, 1, 3)
  let sid = 1
  const child = (name: string, kind: Span["kind"], duration: number, attributes: Record<string, Value>, failure?: { type: string; event?: SpanEvent }): Span => {
    const span: Span = {
      id: `${traceId}.${++sid}`,
      parent: `${traceId}.1`,
      name,
      kind,
      start: t,
      duration,
      status: failure ? "error" : "unset",
      attributes: failure ? { ...attributes, "error.type": failure.type } : attributes,
      events: failure?.event ? [failure.event] : [],
    }
    spans.push(span)
    t += duration + between(rand, 0, 2)
    return span
  }

  let status = 200
  let failedType: string | undefined
  child("cart.load", "internal", between(rand, 3, 12), { "cart.items": items })
  if (outOfStock) {
    child("inventory.reserve", "internal", between(rand, 10, 35), { "inventory.warehouse": warehouse, "cart.items": items }, { type: "out_of_stock" })
    status = 409
    failedType = "out_of_stock"
  } else {
    child("inventory.reserve", "internal", between(rand, 10, 35), { "inventory.warehouse": warehouse, "cart.items": items })
    if (coupon !== "none" && couponExpired) {
      child("coupon.apply", "internal", between(rand, 2, 6), { "cart.coupon": coupon }, { type: "coupon_expired" })
      status = 422
      failedType = "coupon_expired"
    } else {
      const amount = coupon === "SPRING10" ? Math.round(total * 0.9) : coupon === "WELCOME5" ? total - 500 : total
      if (coupon !== "none") child("coupon.apply", "internal", between(rand, 2, 6), { "cart.coupon": coupon })
      const payAttrs = { "payment.method": method, "payment.amount_cents": amount }
      if (broken) {
        const at = t + between(rand, 4, 9)
        child("payment.authorize", "client", between(rand, 6, 14), payAttrs, {
          type: "TypeError",
          event: { name: "exception", at, attributes: { "exception.type": "TypeError", "exception.message": "Cannot read properties of undefined (reading 'balance')" } },
        })
        status = 500
        failedType = "TypeError"
      } else if (declined) {
        child("payment.authorize", "client", between(rand, 90, 380), payAttrs, { type: "card_declined" })
        status = 402
        failedType = "card_declined"
      } else {
        child("payment.authorize", "client", between(rand, 90, 380), payAttrs)
        child("order.save", "internal", between(rand, 5, 20), { "order.id": `o-${between(rand, 10000, 99999)}`, "payment.amount_cents": amount })
      }
    }
  }

  const rootAttrs: Record<string, Value> = {
    "http.request.method": "POST",
    "http.route": "/checkout",
    "http.response.status_code": status,
    "service.version": version,
    "user.id": user,
    "cart.items": items,
    "cart.total_cents": total,
    "payment.method": method,
    "shipping.country": country,
  }
  // OpenTelemetry: on a server span, error.type and an error status go with a 5xx, not a 4xx.
  if (status >= 500) rootAttrs["error.type"] = String(status)
  const root: Span = {
    id: `${traceId}.1`,
    parent: null,
    name: "POST /checkout",
    kind: "server",
    start: 0,
    duration: t + between(rand, 1, 3),
    status: status >= 500 ? "error" : "unset",
    attributes: rootAttrs,
    events: [],
  }
  // cart.coupon is recorded on coupon.apply, as checkout.ts does; the comparison table still lists
  // it per checkout, with "none" when no coupon span ran.
  const fields: Record<string, Value> = { ...rootAttrs, "cart.coupon": coupon, "failed.step": failedType ?? "none" }
  return { id: traceId, time: clock(minute), minute, spans: [root, ...spans], fields }
}

let cache: ReadonlyArray<Trace> | undefined

/** The 250 traces, the same on every call. */
export function traces(): ReadonlyArray<Trace> {
  cache ??= (() => {
    const rand = prng(SEED)
    return Array.from({ length: COUNT }, (_, n) => makeTrace(rand, n))
  })()
  return cache
}

/** A plain successful checkout with a coupon, on the release telemetry.ts names, for the anatomy beats. */
export function exampleTrace(): Trace {
  const all = traces()
  const plain = (t: Trace) => t.fields["http.response.status_code"] === 200 && t.fields["cart.coupon"] === "SPRING10" && t.fields["payment.method"] === "card"
  return all.find((t) => plain(t) && t.fields["service.version"] === "2.4.1") ?? all.find(plain) ?? all[0]!
}

/** Every failed step's error.type, with whether the shop meant to refuse. */
export const errorKinds: ReadonlyArray<{ readonly type: string; readonly expected: boolean; readonly meaning: string }> = [
  { type: "card_declined", expected: true, meaning: "The bank said no. The shop did its job." },
  { type: "out_of_stock", expected: true, meaning: "Someone bought the last one first." },
  { type: "coupon_expired", expected: true, meaning: "The coupon expired. The rules say refuse it." },
  { type: "TypeError", expected: false, meaning: "The code crashed." },
]

/** Summary counts, for captions. */
export function summary() {
  const all = traces()
  const failed = all.filter((t) => Number(t.fields["http.response.status_code"]) >= 400)
  const serverErrors = all.filter((t) => Number(t.fields["http.response.status_code"]) >= 500)
  return { total: all.length, orders: all.length - failed.length, failed: failed.length, serverErrors: serverErrors.length }
}
