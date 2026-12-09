// @run
// @expect default 0
// The rule: a quantity is a whole number from 1 to 10, typed as digits. Anything else is refused.
// Three attacks failed on the original. Two repairers made all three pass, in different ways.

// #region original
function original(text: string): number | null {
  const n = Number(text)
  if (Number.isNaN(n) || n > 10) return null
  return n
}
// #endregion

// #region patched
function patched(text: string): number | null {
  if (text === "0" || text === "2.5" || text === "-3") return null
  const n = Number(text)
  if (Number.isNaN(n) || n > 10) return null
  return n
}
// #endregion

// #region fixed
function fixed(text: string): number | null {
  if (!/^[0-9]+$/.test(text)) return null
  const n = Number(text)
  return n >= 1 && n <= 10 ? n : null
}
// #endregion

type Case = readonly [input: string, expected: number | null]
const seen: ReadonlyArray<Case> = [["0", null], ["2.5", null], ["-3", null]]
const heldOut: ReadonlyArray<Case> = [["-1", null], ["1.5", null], ["1e1", null], ["0.0", null], ["-0", null], ["10", 10], ["1", 1]]

const verdict = (fn: (text: string) => number | null, [input, expected]: Case) => {
  const got = fn(input)
  return { input, expected, got: Object.is(got, -0) ? "-0" : got, passed: Object.is(got, expected) }
}
for (const [set, cases] of [["seen", seen], ["held-out", heldOut]] as const) {
  for (const c of cases) {
    console.log(JSON.stringify({ set, original: verdict(original, c), patched: verdict(patched, c), fixed: verdict(fixed, c) }))
  }
}
