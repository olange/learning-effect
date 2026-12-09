// Kill it, mark it, or let it go. Five real survivors of renewLoan (captured from StrykerJS); the
// room puts each in a bin, then turns the cards over to see what the authors would do and why.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"

export const BINS = [
  { id: "test", label: "Write a test", def: "The change breaks a rule, and no test says so." },
  { id: "mark", label: "Equivalent: mark it in the code", def: "No input can tell the mutant from the original." },
  { id: "let-go", label: "Not worth a test", def: "A test could tell them apart, but nobody relies on the difference." },
] as const
export type BinId = (typeof BINS)[number]["id"]

export interface TriageCard {
  readonly id: string
  readonly line: number
  readonly mutator: string
  readonly minus: string
  readonly plus: string
  readonly answer: BinId
  /** Why, as HTML. One or two sentences. */
  readonly whyHtml: string
}

export default function Triage({ cards }: { cards: ReadonlyArray<TriageCard> }) {
  const [place, setPlace] = useState<Readonly<Record<string, BinId>>>({})
  const [held, setHeld] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  const put = (id: string, bin: BinId) => {
    setPlace({ ...place, [id]: bin })
    setHeld(null)
  }
  const unplaced = cards.filter((c) => place[c.id] === undefined)

  const card = (c: TriageCard) => {
    const where = place[c.id]
    const right = shown && where === c.answer
    return (
      <div key={c.id} class={`tri-card ${shown ? (right ? "is-right" : "is-other") : ""}`}>
        <button
          type="button"
          class="tri-pick"
          draggable={!shown}
          disabled={shown}
          aria-pressed={held === c.id}
          onDragStart={(e) => {
            e.dataTransfer?.setData("text/plain", c.id)
            setHeld(c.id)
          }}
          onClick={() => setHeld(held === c.id ? null : c.id)}
        >
          <span class="tri-where">
            renew-loan.ts:{c.line} · {c.mutator}
          </span>
          <span class="tri-diff">
            <span class="tri-minus">- {c.minus}</span>
            <span class="tri-plus">+ {c.plus}</span>
          </span>
        </button>
        {shown && (
          <div class="tri-why">
            <p class="tri-verdict">
              {right ? <Icon name="check" /> : <Icon name="arrow" />} {BINS.find((b) => b.id === c.answer)?.label}
            </p>
            <p dangerouslySetInnerHTML={{ __html: c.whyHtml }} />
          </div>
        )}
      </div>
    )
  }

  const zone = (bin: BinId | "tray", label: string, def?: string) => {
    const inside = bin === "tray" ? unplaced : cards.filter((c) => place[c.id] === bin)
    return (
      <div
        key={bin}
        class={`tri-bin ${bin === "tray" ? "tri-tray" : ""}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const id = e.dataTransfer?.getData("text/plain")
          if (id && bin !== "tray") put(id, bin)
        }}
      >
        {bin === "tray" ? (
          <p class="tri-bin-head tri-tray-head">{label}</p>
        ) : (
          <button type="button" class="tri-bin-head" disabled={held === null || shown} onClick={() => held && put(held, bin)}>
            <span>{label}</span>
            {held !== null && !shown && <span class="cad-put">Put here</span>}
          </button>
        )}
        {def && <p class="tri-def">{def}</p>}
        <div class="tri-cards">{inside.map(card)}</div>
      </div>
    )
  }

  return (
    <div class="tri">
      {(unplaced.length > 0 || !shown) && zone("tray", unplaced.length > 0 ? "Survivors to sort: click one, then a bin, or drag it" : "All sorted")}
      <div class="tri-bins">{BINS.map((b) => zone(b.id, b.label, b.def))}</div>
      {shown && (() => {
        const count = (bin: BinId) => cards.filter((c) => c.answer === bin).length
        const lines = (bin: BinId) => {
          const ls = cards.filter((c) => c.answer === bin).map((c) => c.line)
          return `${ls.length === 1 ? "line" : "lines"} ${ls.join(" and ")}`
        }
        const n = (k: number) => ["no", "one", "two", "three", "four", "five"][k] ?? String(k)
        const matched = cards.filter((c) => place[c.id] === c.answer).length
        return (
          <p class="tri-answer reveal-answer" aria-live="polite">
            <strong>
              {n(count("test")).replace(/^./, (x) => x.toUpperCase())} of the {cards.length} need{count("test") === 1 ? "s" : ""} a test ({lines("test")}): {count("test") === 1 ? "it breaks" : "they break"} a rule of <code>renewLoan</code> and no test says so.
            </strong>{" "}
            {n(count("mark")).replace(/^./, (x) => x.toUpperCase())} {count("mark") === 1 ? "is" : "are"} equivalent ({lines("mark")}): no input gets a different answer, so mark {count("mark") === 1 ? "it" : "them"} in the code. {n(count("let-go")).replace(/^./, (x) => x.toUpperCase())} {count("let-go") === 1 ? "is" : "are"} not worth a test ({lines("let-go")}).{Object.keys(place).length > 0 ? ` You put ${matched} of ${cards.length} in the same bin as we did.` : ""}
          </p>
        )
      })()}
      {!shown && (
        <div class="code-controls">
          <PredictButton prompt="Sort all four. Which of them need a test?" label="Turn the cards over" onReveal={() => setShown(true)} />
        </div>
      )}
    </div>
  )
}
