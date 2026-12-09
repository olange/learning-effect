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

/** Lend a book. If someone already has it, say so instead. */
function lend(loans: Loans, title: string, member: string): string {
  if (!loans.save({ title, member })) return `${title} is out`
  return `${member} has ${title}`
}

function test(name: string, body: () => void) {
  try {
    body()
    console.log(`✔ ${name}`)
  } catch (error) {
    console.log(`✖ ${name}`)
    console.log(`  ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`)
  }
}

// #region fake
class FakeLoans implements Loans {
  readonly holders = new Map<string, string>()
  save({ title, member }: Loan) {
    const holder = this.holders.get(title)
    if (holder !== undefined) throw new Error(`${title} is already on loan to ${holder}`)
    this.holders.set(title, member)
    return true
  }
}
// #endregion

// #region test
test("Bo asks for Dune, which Ada has", () => {
  const fake = new FakeLoans()
  fake.save({ title: "Dune", member: "Ada" })

  assert.equal(lend(fake, "Dune", "Bo"), "Dune is out")
})
// #endregion
