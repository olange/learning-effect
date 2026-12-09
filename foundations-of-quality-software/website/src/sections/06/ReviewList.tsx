// A whole review list against the same claims written as attacks: five sentences a reviewer wrote
// about the coupon code, each turned into a test with the expectation the written rules give, and
// run on the code in the browser. The room predicts how many claims survive, then sees each one's
// verdict. Uses the same code and rules as "From a claim to an attack" (shop.ts).
import { useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { discountCents, rulesDiscountCents, type Attack } from "./shop.ts"

interface Item {
  readonly said: string
  readonly attack: Omit<Attack, "expected">
}

const LIST: ReadonlyArray<Item> = [
// None of these inputs is one of the three "Our attack" reveals in the widget above.
  { said: "Lowercase save10 still gets the discount.", attack: { subtotal: 5000, codes: ["save10"] } },
  { said: "A $5.00 order with SAVE10 still gets money off.", attack: { subtotal: 500, codes: ["SAVE10"] } },
  { said: "An order of exactly $20.00 gets no discount.", attack: { subtotal: 2000, codes: ["SAVE10"] } },
  { said: "SAVE10 entered three times takes 30% off.", attack: { subtotal: 5000, codes: ["SAVE10", "SAVE10", "SAVE10"] } },
  { said: "SAVE10 next to a made-up code loses its discount.", attack: { subtotal: 3000, codes: ["SAVE10", "FREE"] } },
]

const show = (a: Item["attack"]) => `discountCents(${a.subtotal}, [${a.codes.map((c) => JSON.stringify(c)).join(", ")}])`

export default function ReviewList() {
  const [ran, setRan] = useState(false)
  const rows = LIST.map((item) => {
    const expected = rulesDiscountCents(item.attack.subtotal, item.attack.codes)
    const got = discountCents(item.attack.subtotal, item.attack.codes)
    return { ...item, expected, got, real: got !== expected }
  })
  const real = rows.filter((r) => r.real).length
  return (
    <div class="rl">
      <ol class="rl-list">
        {rows.map((r, i) => (
          <li key={i} class={`rl-row card ${ran ? (r.real ? "is-real" : "is-false") : ""}`}>
            <p class="rl-said">“{r.said}”</p>
            <p class="rl-attack">As an attack: <code>{show(r.attack)}</code> should be <code>{r.expected}</code>, as the rules give.</p>
            {ran && (
              <p class="rl-verdict">
                <Icon name={r.real ? "check" : "cross"} />
                {r.real ? `Returns ${r.got}: the test fails, so the claim is real.` : `Returns ${r.got}: the test passes, so the claim is a false alarm.`}
              </p>
            )}
          </li>
        ))}
      </ol>
      {!ran ? (
        <PredictButton prompt="Five sentences from one review, each written as an attack with the discount the rules give. How many of the five claims will survive, with a test that fails on the code?" label="Run all five" onReveal={() => setRan(true)} />
      ) : (
        <p class="rl-answer">
          <strong>{real} of the {rows.length} claims are real; the other {rows.length - real} are false alarms.</strong> As a list, all five read the same, and someone would have had to check each by hand. Written as attacks, the false alarms disappear the moment they run, because their tests pass.
        </p>
      )}
    </div>
  )
}
