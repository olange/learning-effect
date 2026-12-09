// What travels: the report bundle for the library afternoon, laid open. Switches scrub it; the
// size, the personal-data light and "still replays" are worked out from the bundle as it stands,
// by serialising it and running its requests through the desk version it names.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import type { Reply, Request } from "../../snippets/09/library.ts"
import { deployed, play, sameReply, tape } from "./afternoon.ts"

type Names = "keep" | "alias" | "delete"

const MEMBERS: Readonly<Record<string, { readonly name: string; readonly email: string; readonly card: string }>> = {
  ana: { name: "Ana Lima", email: "ana.lima@example.com", card: "LC-4471-0921" },
  ben: { name: "Ben Okafor", email: "ben.okafor@example.com", card: "LC-4471-3385" },
  cy: { name: "Cy Moreau", email: "cy.moreau@example.com", card: "LC-4471-5012" },
  dev: { name: "Dev Patel", email: "dev.patel@example.com", card: "LC-4471-7764" },
  eli: { name: "Eli Novak", email: "eli.novak@example.com", card: "LC-4471-9140" },
}
const ALIASES: Readonly<Record<string, string>> = Object.fromEntries(Object.keys(MEMBERS).map((who, i) => [who, `m${i + 1}`]))

interface Bundle {
  readonly app: string
  readonly recordedAt: string
  readonly expires?: string
  readonly members?: Readonly<Record<string, unknown>>
  readonly snapshot: Readonly<Record<string, unknown>>
  readonly requests: ReadonlyArray<Readonly<Record<string, string>>>
  readonly replies: ReadonlyArray<Readonly<Record<string, string | number>>>
}

function build(names: Names, mask: boolean, expiry: boolean): Bundle {
  const who = (w: string) => (names === "alias" ? (ALIASES[w] ?? w) : w)
  const request = (at: string, r: Request): Record<string, string> => {
    if (r._tag === "Return" || names === "delete") return { at, _tag: r._tag, book: r.book }
    return { at, _tag: r._tag, book: r.book, who: who(r.who) }
  }
  const reply = (r: Reply): Record<string, string | number> =>
    r._tag === "Lent" || r._tag === "HeldFor" ? (names === "delete" ? { _tag: r._tag } : { _tag: r._tag, who: who(r.who) }) : { ...r }
  const members = names === "delete"
    ? undefined
    : Object.fromEntries(Object.entries(MEMBERS).map(([k, m]) => [
        who(k),
        names === "alias"
          ? mask ? {} : { email: m.email, card: m.card }
          : mask ? { name: m.name } : { name: m.name, email: m.email, card: m.card },
      ]))
  return {
    app: "loan-desk 1.4.2",
    recordedAt: "2026-12-06T13:00:00+01:00",
    ...(expiry ? { expires: "2026-12-20" } : {}),
    ...(members ? { members } : {}),
    snapshot: { at: "13:00", books: { Dune: "on the shelf", Emma: "on the shelf", Kindred: "on the shelf" } },
    requests: tape.map((e) => request(e.at, e.request)),
    replies: tape.map((e) => reply(e.reply)),
  }
}

/** Run the bundle's requests through the desk it names, and compare every reply. Returns the
 *  number of the first request the replay cannot rerun or whose reply differs, or null if every
 *  reply matches. */
function firstBreak(b: Bundle): number | null {
  const list: Array<readonly [string, Request]> = []
  for (const [i, r] of b.requests.entries()) {
    const at = r["at"] ?? ""
    const book = r["book"] ?? ""
    if (r["_tag"] === "Return") list.push([at, { _tag: "Return", book }])
    else if (r["who"] === undefined) return i + 1
    else list.push([at, { _tag: r["_tag"] === "Borrow" ? "Borrow" : "Reserve", book, who: r["who"] }])
  }
  const bad = play(deployed, list).findIndex((e, i) => !sameReply(e.reply, b.replies[i] as Reply))
  return bad === -1 ? null : bad + 1
}

/** Names or contact details left in the bundle: "yes"; only aliases that could be joined back: "aliased"; neither: "none". */
const identifying = (b: Bundle, names: Names): "yes" | "aliased" | "none" =>
  names === "keep" || JSON.stringify(b.members ?? {}).includes("@") ? "yes" : names === "alias" ? "aliased" : "none"

export default function WhatTravels() {
  const [names, setNames] = useState<Names>("keep")
  const [mask, setMask] = useState(false)
  const [expiry, setExpiry] = useState(false)
  const bundle = build(names, mask, expiry)
  const json = JSON.stringify(bundle, null, 2)
  const bytes = new TextEncoder().encode(JSON.stringify(bundle)).length
  const who = identifying(bundle, names)
  const breaks = firstBreak(bundle)
  const ok = breaks === null

  return (
    <div class="wt">
      <div class="wt-controls card">
        <div class="wt-group" role="radiogroup" aria-label="People's names">
          <span class="wt-label">Names</span>
          {(["keep", "alias", "delete"] as const).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={names === n} class="btn" aria-pressed={names === n} onClick={() => setNames(n)}>
              {n === "keep" ? "Keep" : n === "alias" ? "Replace with aliases" : "Delete"}
            </button>
          ))}
        </div>
        <button type="button" role="switch" aria-checked={mask} class={`dd-switch ${mask ? "is-on" : ""}`} onClick={() => setMask(!mask)}>
          <span class="dd-knob" aria-hidden="true" />
          Drop emails and card numbers
        </button>
        <button type="button" role="switch" aria-checked={expiry} class={`dd-switch ${expiry ? "is-on" : ""}`} onClick={() => setExpiry(!expiry)}>
          <span class="dd-knob" aria-hidden="true" />
          Expires in 14 days
        </button>
      </div>

      <div class="wt-grid">
        <pre class="wt-json code" tabIndex={0} aria-label="The report bundle as JSON">{json}</pre>
        <div class="wt-lights">
          <div class="wt-light card">
            <span class="wt-k">Size</span>
            <span class="wt-v">{(bytes / 1024).toFixed(1)} KB</span>
          </div>
          <div class={`wt-light card ${who === "yes" ? "is-bad" : who === "aliased" ? "is-warn" : "is-good"}`}>
            <span class="wt-k">Names and contact details</span>
            <span class="wt-v">
              <Icon name={who === "none" ? "check" : "cross"} />
              {who === "yes" ? "yes" : who === "aliased" ? "aliases only" : "none left"}
            </span>
          </div>
          <div class={`wt-light card ${ok ? "is-good" : "is-bad"}`}>
            <span class="wt-k">Still replays</span>
            <span class="wt-v"><Icon name={ok ? "check" : "cross"} />{ok ? "every reply" : `no: it breaks at request ${breaks}, the first one that needs a name`}</span>
          </div>
          <div class={`wt-light card ${expiry ? "is-good" : "is-warn"}`}>
            <span class="wt-k">Expiry</span>
            <span class="wt-v">{expiry ? bundle.expires : "never"}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
