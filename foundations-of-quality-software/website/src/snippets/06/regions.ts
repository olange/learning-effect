// @run
// @expect default 0
// The two input regions the shop does not show: state and history, and time and concurrency. Each
// has a rule, code that breaks it on purpose (this teaching example's own mistakes), and one attack
// written as a test. The page shows the code and this file's output.

// #region state
// Rule: an order cannot be cancelled once it has shipped.
class Order {
  status: "placed" | "shipped" | "cancelled" = "placed"
  ship() { this.status = "shipped" }
  cancel() { this.status = "cancelled" } // wrong on purpose: it never checks the status
}

// The attack: aim at what happened before. Ship it, then cancel it.
const order = new Order()
order.ship()
order.cancel()
const stateFails = order.status !== "shipped"
// #endregion

// #region time
// Rule: a coupon can be redeemed once.
const used = new Set<string>()
async function redeem(code: string): Promise<boolean> {
  if (used.has(code)) return false
  await new Promise((resolve) => setTimeout(resolve, 10)) // look the coupon up in the database
  used.add(code)
  return true
}

// The attack: aim at two people at once. Redeem the same coupon from two tabs together.
const results = await Promise.all([redeem("SAVE10"), redeem("SAVE10")])
const succeeded = results.filter(Boolean).length
const timeFails = succeeded !== 1
// #endregion

console.log(`State and history: after ship then cancel, the status is ${order.status}; the rule requires shipped. ${stateFails ? "The attack fails on this code: the bug is demonstrated." : "The attack passes."}`)
console.log(`Time and concurrency: two redeems at once, ${succeeded} succeeded; the rule allows 1. ${timeFails ? "The attack fails on this code: the bug is demonstrated." : "The attack passes."}`)
