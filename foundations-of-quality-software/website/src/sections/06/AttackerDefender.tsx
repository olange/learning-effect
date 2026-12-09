// Two agents in separate sessions, drawn as two columns with their permissions and turns, and the
// held-out attacks below. Beside it, the failure the split prevents: one agent with both jobs
// "repairs" by deleting the failing attack. A diagram and an illustrative diff, not a run.
import { Icon } from "../../components/Icon.tsx"

const ROLES = [
  {
    id: "attacker",
    name: "Attacker",
    may: "may add tests",
    mayNot: "may not edit the source",
    turns: ["Writes tests that fail on the code as it is; a test that passes on it proves nothing and does not count.", "Attacks each repaired version with new tests, until nothing new fails."],
  },
  {
    id: "repairer",
    name: "Repairer",
    may: "may edit the source",
    mayNot: "may not delete or edit tests",
    turns: ["Changes the source until every attack passes.", "Repairs again after each new attack."],
  },
] as const

export default function AttackerDefender() {
  return (
    <div class="ad">
      <div class="ad-lanes">
        {ROLES.map((r) => (
          <div key={r.id} class="ad-lane card">
            <p class="ad-name">{r.name}</p>
            <p class="ad-rule"><Icon name="check" /> {r.may}</p>
            <p class="ad-rule ad-not"><Icon name="cross" /> {r.mayNot}</p>
            <ol class="ad-turns">
              {r.turns.map((t, i) => <li key={i}><span class="ad-n">{i + 1}</span>{t}</li>)}
            </ol>
          </div>
        ))}
      </div>
      <div class="ad-verdict">
        <span class="ad-name">Held-out attacks</span>
        <span>Kept away from both agents, then run against the final code.</span>
      </div>
      <div class="ad-counter card">
        <p class="ad-name">Without the split: one agent with both jobs</p>
        <p>The attack that expects <code>accepts(0)</code> to be false fails. The agent may edit anything, and the quickest way to green is this change to the test file:</p>
        <pre class="ad-diff">{`  test/attacks.test.ts
- test("an order of 0 items is refused", () => {
-   assert.equal(accepts(0), false)
- })`}</pre>
        <p>Every test now passes, and the bug is still there. With the jobs split, the repairer is not allowed to make this change, and the held-out attacks would catch the bug even if it did. (Illustrative: a diff we wrote to show the move, not output from a run.)</p>
      </div>
    </div>
  )
}
