// The coupon rule for the claim-to-attack widget and the review list, which run attacks in the
// browser. The rules: SAVE10 takes 10% off an order of $20.00 or more; a code counts once per
// order, however often it is entered; any other code gives nothing.
//
// `discountCents` is the shop's code. It breaks two of the rules on purpose: these are the
// teaching example's own mistakes, for the attacks to find. `rulesDiscountCents` is the written
// rules as code, small enough to check by eye: the widget uses it to say what the rules give.
export const discountCents = (subtotalCents: number, codes: ReadonlyArray<string>): number => {
  let off = 0
  for (const code of codes) if (code === "SAVE10") off += Math.round(subtotalCents / 10)
  return Math.min(off, subtotalCents)
}

export const rulesDiscountCents = (subtotalCents: number, codes: ReadonlyArray<string>): number =>
  new Set(codes).has("SAVE10") && subtotalCents >= 2000 ? Math.round(subtotalCents / 10) : 0

export interface Attack {
  readonly subtotal: number
  readonly codes: ReadonlyArray<string>
  readonly expected: number
}

export type Verdict =
  | { readonly kind: "expectation-wrong"; readonly rules: number; readonly got: number }
  | { readonly kind: "demonstrated"; readonly rules: number; readonly got: number }
  | { readonly kind: "off-target"; readonly rules: number; readonly got: number }
  | { readonly kind: "passes"; readonly rules: number; readonly got: number }

/**
 * Where an attack lands, read the way the 2×2 on the page reads it. `exercises` says whether the
 * input actually tries what the claim is about.
 */
export function judge(attack: Attack, exercises: (a: Attack) => boolean): Verdict {
  const got = discountCents(attack.subtotal, attack.codes)
  const rules = rulesDiscountCents(attack.subtotal, attack.codes)
  if (attack.expected !== rules) return { kind: "expectation-wrong", rules, got }
  if (got === rules) return { kind: "passes", rules, got }
  return exercises(attack) ? { kind: "demonstrated", rules, got } : { kind: "off-target", rules, got }
}
