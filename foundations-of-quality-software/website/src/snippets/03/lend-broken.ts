// @run
// @expect default 0
import assert from "node:assert/strict"

interface Loan {
  readonly title: string
  readonly member: string
}
interface Loans {
  /** Records a loan and returns true. The real store throws if the book is already out. */
  save(loan: Loan): boolean
}

// #region lend
/** A broken lend: it never records a loan, and tells everyone the book is out. */
function lend(loans: Loans, title: string, member: string): string {
  return `${title} is out`
}
// #endregion

function test(name: string, body: () => void) {
  try {
    body()
    console.log(`✔ ${name}`)
  } catch (error) {
    console.log(`✖ ${name}`)
    console.log(`  ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`)
  }
}

// The same mock test as before, unchanged.
test("Bo asks for Dune, which Ada has", () => {
  const mock: Loans = {
    save: (loan) => {
      assert.deepEqual(loan, { title: "Dune", member: "Bo" }) // the call it expects
      return false // what its author believes the store answers when the book is out
    },
  }

  assert.equal(lend(mock, "Dune", "Bo"), "Dune is out")
})
