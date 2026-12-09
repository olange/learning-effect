// "Claim to attack": three sentences from a code review of the shop's coupon code. For each, the
// attendee writes the attack (a subtotal, the codes entered, and the discount they expect the rules
// to require), runs it on the code in the browser, and gets a verdict read like the 2×2 above: the
// widget works out what the written rules give, says when the expectation is wrong, when the input
// does not try the claim, and only otherwise whether the claim is demonstrated or a false alarm.
// Then our own attack for the same claim is shown and judged the same way.
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { judge, type Attack, type Verdict } from "./shop.ts"

export interface Claim {
  readonly id: string
  readonly said: string
  /** Does an input actually try what the claim is about? */
  readonly exercises: (a: Attack) => boolean
  /** What an input must do to try the claim, for the "off target" verdict. */
  readonly needs: string
  readonly ours: Attack
}

export const CLAIMS: ReadonlyArray<Claim> = [
  {
    id: "twice",
    said: "“Entering the same code twice doubles the discount.”",
    exercises: (a) => a.codes.filter((c) => c === "SAVE10").length >= 2 && a.subtotal >= 2000,
    needs: "enter SAVE10 at least twice, on an order of $20.00 or more",
    ours: { subtotal: 10000, codes: ["SAVE10", "SAVE10"], expected: 1000 },
  },
  {
    id: "unknown",
    said: "“A made-up code still gets a discount.”",
    exercises: (a) => a.codes.length > 0 && a.codes.every((c) => c !== "SAVE10"),
    needs: "enter only codes other than SAVE10",
    ours: { subtotal: 10000, codes: ["FREE"], expected: 0 },
  },
  {
    id: "small",
    said: "“Orders under $20 still get the discount.”",
    exercises: (a) => a.subtotal < 2000 && a.codes.length === 1 && a.codes[0] === "SAVE10",
    needs: "enter SAVE10 once, on an order under $20.00",
    ours: { subtotal: 1500, codes: ["SAVE10"], expected: 0 },
  },
]

export const show = (a: Attack) => `discountCents(${a.subtotal}, [${a.codes.map((c) => JSON.stringify(c)).join(", ")}])`

export function verdictText(v: Verdict, claim: Claim, attack: Attack): string {
  switch (v.kind) {
    case "expectation-wrong":
      return `The rules give ${v.rules}, not ${attack.expected}, so this test would fail or pass for the wrong reason: the expectation is wrong. Fix it from the rules first, as with attack D above.`
    case "off-target":
      return `It fails, so the code has a bug, but this input does not try this claim: to test it, ${claim.needs}. It shows a different bug, not the one claimed.`
    case "demonstrated":
      return `The code returns ${v.got}; the rules give ${v.rules}. The test fails on the code, the expectation is right, and the input tries the claim: the claim is demonstrated.`
    case "passes":
      return claim.exercises(attack)
        ? `The code returns ${v.got}, which is what the rules give, so the test passes and proves nothing about a bug. This input tries the claim, so the claim is a false alarm.`
        : `The code returns ${v.got}, which is what the rules give, so the test passes and proves nothing. This input does not try the claim either: to test it, ${claim.needs}.`
  }
}

function VerdictLine({ attack, claim, who = "You" }: { attack: Attack; claim: Claim; who?: string }) {
  const v = judge(attack, claim.exercises)
  const good = v.kind === "demonstrated"
  const mixed = v.kind === "expectation-wrong" || v.kind === "off-target"
  return (
    <div class={`cta-verdict ${good ? "is-fails" : mixed ? "is-wrong" : "is-passes"}`}>
      <Icon name={good ? "check" : "cross"} />
      <div>
        <p><code>{show(attack)}</code> returns <code>{v.got}</code>. {who} expected <code>{attack.expected}</code>; the written rules give <code>{v.rules}</code>.</p>
        <p>{verdictText(v, claim, attack)}</p>
      </div>
    </div>
  )
}

function ClaimCard({ claim }: { claim: Claim }) {
  const [subtotal, setSubtotal] = useState("")
  const [codes, setCodes] = useState("")
  const [expected, setExpected] = useState("")
  const [ran, setRan] = useState<Attack | null>(null)
  const [showOurs, setShowOurs] = useState(false)
  const parsed = { subtotal: Number(subtotal), codes: codes.split(",").map((c) => c.trim()).filter((c) => c !== ""), expected: Number(expected) }
  const ready = subtotal.trim() !== "" && expected.trim() !== "" && Number.isInteger(parsed.subtotal) && Number.isInteger(parsed.expected)
  return (
    <div class="cta-card card">
      <p class="cta-said">{claim.said}</p>
      <div class="cta-form">
        <label>
          <span>Subtotal, in cents</span>
          <input type="number" inputMode="numeric" value={subtotal} onInput={(e) => setSubtotal((e.currentTarget as HTMLInputElement).value)} />
        </label>
        <label>
          <span>Codes entered, separated by commas</span>
          <input type="text" spellcheck={false} value={codes} placeholder="SAVE10" onInput={(e) => setCodes((e.currentTarget as HTMLInputElement).value)} />
        </label>
        <label>
          <span>Discount you expect the rules to require, in cents</span>
          <input type="number" inputMode="numeric" value={expected} onInput={(e) => setExpected((e.currentTarget as HTMLInputElement).value)} />
        </label>
        <button type="button" class="btn btn-primary" disabled={!ready} onClick={() => setRan(parsed)}>
          Run on the code
        </button>
      </div>
      {ran && <VerdictLine attack={ran} claim={claim} />}
      {ran && !showOurs && (
        <button type="button" class="btn btn-quiet" onClick={() => setShowOurs(true)}>Show our attack</button>
      )}
      {showOurs && (
        <div class="cta-ours">
          <p class="cta-sub">Our attack:</p>
          <VerdictLine attack={claim.ours} claim={claim} who="We" />
        </div>
      )}
    </div>
  )
}

export default function ClaimToAttack() {
  return (
    <div class="cta">
      {CLAIMS.map((c) => <ClaimCard key={c.id} claim={c} />)}
    </div>
  )
}
