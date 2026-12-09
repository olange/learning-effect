// @run
// @expect default 0
import assert from "node:assert/strict"

// #region lend
interface Loan {
  readonly title: string
  readonly member: string
}
/** In this example the store needs only save. */
interface Loans {
  /** Records a loan and returns true. The real store throws if the book is already out. */
  save(loan: Loan): boolean
}

/** Lend a book. If someone already has it, say so instead. */
function lend(loans: Loans, title: string, member: string): string {
  if (!loans.save({ title, member })) return `${title} is out`
  return `${member} has ${title}`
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

// #region test
test("Bo asks for Dune, which Ada has", () => {
  const mock: Loans = {
    save: (loan) => {
      assert.deepEqual(loan, { title: "Dune", member: "Bo" }) // the call it expects
      return false // what its author believes the store answers when the book is out
    },
  }

  assert.equal(lend(mock, "Dune", "Bo"), "Dune is out")
})
// #endregion
