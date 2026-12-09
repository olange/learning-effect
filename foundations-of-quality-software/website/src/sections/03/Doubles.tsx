// The test doubles, one card each, plus the real thing. Each card shows the code and what happens
// when the code under test calls it. The calls are described, not run.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { onTabListKey } from "../../lib/tabs.ts"

export interface DoubleCard {
  readonly id: string
  readonly name: string
  /** What it does, one sentence. HTML from inline(). */
  readonly does: string
  /** How it can mislead a test. HTML from inline(). */
  readonly lies: string
  /** State set up before the call, shown above it, if any. */
  readonly setup?: string
  /** The call and what comes back. */
  readonly call: string
  readonly reply: string
  readonly replyTone: "ok" | "bad" | "muted"
  /** Highlighted code. */
  readonly html: string
}

export default function Doubles({ cards }: { cards: ReadonlyArray<DoubleCard> }) {
  const [index, setIndex] = useState(0)
  const [called, setCalled] = useState(false)
  const card = cards[index]
  if (!card) return null
  const pick = (i: number) => {
    setIndex(i)
    setCalled(false)
  }
  return (
    <div class="dbl">
      <div class="tabs dbl-tabs" role="tablist" aria-label="Test doubles" onKeyDown={onTabListKey}>
        {cards.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            id={`dbl-tab-${c.id}`}
            aria-selected={i === index}
            tabIndex={i === index ? 0 : -1}
            aria-controls="dbl-panel"
            class={`tab dbl-tab ${c.id === "real" ? "is-real" : ""}`}
            onClick={() => pick(i)}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div class="dbl-panel card" id="dbl-panel" role="tabpanel" aria-labelledby={`dbl-tab-${card.id}`}>
        <div class="dbl-text">
          <h3 class="dbl-name">{card.name}</h3>
          <p class="dbl-does" dangerouslySetInnerHTML={{ __html: card.does }} />
          <p class="dbl-lies">
            <span class="dbl-lies-tag">How it can mislead</span>
            <span dangerouslySetInnerHTML={{ __html: card.lies }} />
          </p>
        </div>
        <div class="dbl-code code">
          <div class="code-body" dangerouslySetInnerHTML={{ __html: card.html }} />
        </div>
        {card.setup && <p class="dbl-setup">Already done: <code>{card.setup}</code></p>}
        <div class="dbl-call">
          <code class="dbl-call-line">{card.call}</code>
          <span class={`dbl-arrow ${called ? "is-on" : ""}`} aria-hidden="true">
            <Icon name="arrow" />
          </span>
          <span class={`dbl-reply tone-${card.replyTone}`} aria-live="polite">
            {called ? card.reply : "…"}
          </span>
          <button type="button" class="btn" onClick={() => setCalled(!called)} aria-pressed={called}>
            {called ? "Reset" : "Call it"}
          </button>
        </div>
      </div>
    </div>
  )
}
