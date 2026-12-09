// Types as propositions, programs as proofs. Each card is a signature; the room says whether it
// can be proved, then the card shows the proof, or tsc's refusal and the only ways to force it.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { onTabListKey } from "../../lib/tabs.ts"

export interface Cheat {
  readonly label: string
  readonly html: string
}

export interface SignatureCard {
  readonly id: string
  /** The signature as a type, highlighted. */
  readonly signature: string
  /** An honest proof that compiles, if there is one. */
  readonly proof?: string
  /** An honest attempt and the compiler's refusal, if there is no proof. */
  readonly attempt?: { readonly html: string; readonly error: string; readonly code: string }
  readonly cheats?: ReadonlyArray<Cheat>
  /** One sentence on why. */
  readonly why: string
  /** A worked example: shown answered, with no guess. */
  readonly worked?: boolean
}

export default function SignatureDeck({ cards }: { cards: ReadonlyArray<SignatureCard> }) {
  const [index, setIndex] = useState(0)
  const [proved, setProved] = useState<ReadonlyArray<string>>([])
  const card = cards[index]
  if (!card) return null
  const shown = card.worked === true || proved.includes(card.id)
  return (
    <div class="deck">
      <div class="tabs deck-tabs" role="tablist" aria-label="Signatures" onKeyDown={onTabListKey}>
        {cards.map((c, i) => (
          <button key={c.id} type="button" role="tab" aria-selected={i === index} tabIndex={i === index ? 0 : -1} class="tab deck-tab" onClick={() => setIndex(i)}>
            {c.worked ? "Example" : i}
          </button>
        ))}
      </div>
      <div class="deck-card card">
        <div class="deck-sig">
          <p class="eyebrow">Proposition</p>
          <div class="deck-code" dangerouslySetInnerHTML={{ __html: card.signature }} />
        </div>
        {!shown ? (
          <div class="deck-ask">
            <PredictButton key={card.id} prompt="With noUncheckedIndexedAccess on, can you write a function with this type? No casts, no any, no throw, and it must return." label="Show an implementation" onReveal={() => setProved([...proved, card.id])} />
          </div>
        ) : (
          <div class="deck-answer">
            {card.proof && (
              <>
                <p class="eyebrow">Proof</p>
                <div class="deck-code" dangerouslySetInnerHTML={{ __html: card.proof }} />
                <p class="stamp stamp-good"><Icon name="check" />tsc: no errors</p>
              </>
            )}
            {card.attempt && (
              <>
                <p class="eyebrow">An attempted implementation</p>
                <div class="deck-code" dangerouslySetInnerHTML={{ __html: card.attempt.html }} />
                <p class="stamp stamp-bad"><Icon name="cross" /><span><code>{card.attempt.code}</code> {card.attempt.error}</span></p>
              </>
            )}
            <p class="deck-why">{card.why}</p>
            {card.cheats && (
              <div class="deck-cheats">
                <p class="eyebrow">Ways to bypass the requirement</p>
                <div class="deck-cheat-grid">
                  {card.cheats.map((c) => (
                    <div key={c.label} class="deck-cheat">
                      <span class="deck-cheat-label">{c.label}</span>
                      <div class="deck-code" dangerouslySetInnerHTML={{ __html: c.html }} />
                    </div>
                  ))}
                </div>
                <p class="deck-cheat-note">These examples compile, but they throw, bypass a type check, or never return. They do not meet the requirement to return a correctly typed value.</p>
              </div>
            )}
          </div>
        )}
      </div>
      <div class="deck-nav">
        <button type="button" class="btn btn-quiet" disabled={index === 0} onClick={() => setIndex(index - 1)}>‹ Previous</button>
        <button type="button" class="btn btn-quiet" disabled={index === cards.length - 1} onClick={() => setIndex(index + 1)}>Next ›</button>
      </div>
    </div>
  )
}
