// The attributes the room chose to record on the checkout span, before seeing any. "Ask the traces"
// then compares only those. Kept in this browser only, as a convenience; with no choice saved,
// "Ask the traces" uses every attribute.

export const PICK_KEY = "workshop-10-attribute-picks"
export const PICK_EVENT = "workshop-10-picks"
export const PICKS = 3

export interface Candidate {
  readonly key: string
  /** Why it might help, in a few words. */
  readonly why: string
  /** Its cost, as a short tag: what recording it would cost. */
  readonly cost: string
  readonly costKind: "cheap" | "cardinality" | "privacy"
  /** True when the teaching data has this field, so "Ask the traces" can group by it. */
  readonly inData: boolean
}

export const candidates: ReadonlyArray<Candidate> = [
  { key: "payment.method", why: "card, wallet or gift card", cost: "a few values", costKind: "cheap", inData: true },
  { key: "cart.coupon", why: "which coupon, if any", cost: "a few values", costKind: "cheap", inData: true },
  { key: "service.version", why: "which release served it", cost: "a few values", costKind: "cheap", inData: true },
  { key: "shipping.country", why: "where it ships", cost: "a few values", costKind: "cheap", inData: true },
  { key: "cart.items", why: "how many items", cost: "a few values", costKind: "cheap", inData: true },
  { key: "cart.total_cents", why: "how much the cart cost", cost: "a different value on almost every checkout", costKind: "cardinality", inData: true },
  { key: "user.id", why: "who checked out", cost: "a different value for every user", costKind: "cardinality", inData: true },
  { key: "user.email", why: "how to contact them", cost: "personal data", costKind: "privacy", inData: false },
  { key: "card.number", why: "which card paid", cost: "payment data: never record it", costKind: "privacy", inData: false },
  { key: "request.body", why: "everything the phone sent", cost: "personal data, and large", costKind: "privacy", inData: false },
]

export function readPicks(): ReadonlyArray<string> | null {
  try {
    const raw = localStorage.getItem(PICK_KEY)
    if (!raw) return null
    const list: unknown = JSON.parse(raw)
    return Array.isArray(list) && list.length === PICKS && list.every((k) => typeof k === "string") ? (list as Array<string>) : null
  } catch {
    return null
  }
}

export function savePicks(picks: ReadonlyArray<string> | null): void {
  try {
    if (picks) localStorage.setItem(PICK_KEY, JSON.stringify(picks))
    else localStorage.removeItem(PICK_KEY)
    window.dispatchEvent(new Event(PICK_EVENT))
  } catch {}
}
