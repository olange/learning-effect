// @run
// @expect default 0
// A shop's rules: shipping costs $4.99 and is free when the subtotal is $50.00 or more.
// An order holds 1 to 10 items. Four attacks run against the original and against one repair.

type Shop = { shipping: (subtotalCents: number) => number; accepts: (items: number) => boolean }

// #region original
const original: Shop = {
  shipping: (subtotalCents) => (subtotalCents > 5000 ? 0 : 499),
  accepts: (items) => items <= 10,
}
// #endregion

// #region repair
const repair: Shop = {
  shipping: (subtotalCents) => (subtotalCents >= 5000 ? 0 : 499),
  accepts: (items) => items <= 10,
}
// #endregion

interface Attack {
  readonly id: string
  readonly input: string
  readonly rule: string
  readonly expected: string
  readonly observe: (shop: Shop) => string
}

const attacks: ReadonlyArray<Attack> = [
  { id: "boundary", input: "shipping(5000)", rule: "Free when the subtotal is $50.00 or more.", expected: "0", observe: (s) => String(s.shipping(5000)) },
  { id: "empty", input: "accepts(0)", rule: "An order holds 1 to 10 items.", expected: "false", observe: (s) => String(s.accepts(0)) },
  { id: "easy", input: "shipping(7500)", rule: "Free when the subtotal is $50.00 or more.", expected: "0", observe: (s) => String(s.shipping(7500)) },
  { id: "misread", input: "shipping(5000)", rule: "Read as: free when the subtotal is more than $50.00.", expected: "499", observe: (s) => String(s.shipping(5000)) },
]

for (const a of attacks) {
  const before = a.observe(original)
  const after = a.observe(repair)
  console.log(JSON.stringify({ id: a.id, input: a.input, rule: a.rule, expected: a.expected, before, after }))
}
