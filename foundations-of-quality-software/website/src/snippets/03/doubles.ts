// @expect default 0
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"

// #region interfaces
interface Loan {
  readonly title: string
  readonly member: string
}
interface Loans {
  holder(title: string): string | undefined
  save(loan: Loan): void
}
interface Mailer {
  send(to: string, text: string): void
}
// #endregion

{
// #region dummy
// Fills a parameter this test never reaches.
const mailer: Mailer = {
  send: () => { throw new Error("not used here") },
}
// #endregion
void mailer
}
{
// #region stub
// Answers with whatever the test chose.
const loans: Loans = {
  holder: () => "Ada",
  save: () => {},
}
// #endregion
void loans
}
{
// #region spy
// Records the calls. The test reads them afterwards.
const sent: Array<string> = []
const mailer: Mailer = {
  send: (to, text) => { sent.push(`${to}: ${text}`) },
}
// later: assert.deepEqual(sent, ["Bo: Dune is out"])
// #endregion
void mailer
}
{
// #region mock
// Knows the call it expects, and fails on anything else.
const loans: Loans = {
  holder: () => undefined,
  save: (loan) => assert.deepEqual(loan, { title: "Dune", member: "Bo" }),
}
// #endregion
void loans
}
{
// #region fake
// Works like the real store, in memory, with its rules.
class FakeLoans implements Loans {
  readonly holders = new Map<string, string>()
  holder(title: string) { return this.holders.get(title) }
  save({ title, member }: Loan) {
    const holder = this.holders.get(title)
    if (holder !== undefined) throw new Error(`${title} is already on loan to ${holder}`)
    this.holders.set(title, member)
  }
}
// #endregion
void FakeLoans
}
{
// #region real
// The store the program uses, on a throwaway database.
const db = new DatabaseSync(":memory:")
db.exec("CREATE TABLE loans (title TEXT PRIMARY KEY, member TEXT)")
const loans: Loans = {
  holder: (title) => {
    const row = db.prepare("SELECT member FROM loans WHERE title = ?").get(title)
    return typeof row?.["member"] === "string" ? row["member"] : undefined
  },
  save: ({ title, member }) => { db.prepare("INSERT INTO loans VALUES (?, ?)").run(title, member) },
}
// #endregion
void loans
}
