// A preview of section 08: steps as data. A generated list of View and Clear steps, played into a
// "recently viewed" list and into a model, shrunk to the shortest list where the two differ. The
// shrunk steps play one row at a time; before the last row, the room predicts what the real list
// will show. Runs in the page (steps.ts), seed 2.
import { useMemo, useState } from "preact/hooks"
import { Icon } from "../../components/Icon.tsx"
import { PredictButton } from "../../components/PredictReveal.tsx"
import { hunt, showStep, trace } from "./steps.ts"

const SEED = 2

export default function Steps() {
  const found = useMemo(() => hunt(SEED), [])
  const rows = useMemo(() => (found.ok ? [] : trace(found.shrunk)), [found])
  const [shown, setShown] = useState(1)
  if (found.ok) return <p>No difference found from seed {SEED}.</p>
  const last = rows[rows.length - 1]
  const beforeLast = rows[rows.length - 2]
  return (
    <div class="stp">
      <p class="stp-sub">
        From seed {SEED}, {found.original.length} generated steps shrink to these {found.shrunk.length}: <code>{found.shrunk.map(showStep).join(", ")}</code>.
      </p>
      <table class="stp-table">
        <thead>
          <tr><th>Step</th><th>Real list</th><th>Model</th><th /></tr>
        </thead>
        <tbody>
          {rows.slice(0, shown).map((r, i) => (
            <tr key={i} class={r.agree ? "" : "is-diverged"}>
              <td><code>{showStep(r.step)}</code></td>
              <td><code>[{r.real.join(", ")}]</code></td>
              <td><code>[{r.model.join(", ")}]</code></td>
              <td>
                <span class={`stamp ${r.agree ? "stamp-good" : "stamp-bad"}`}>
                  <Icon name={r.agree ? "check" : "cross"} />
                  {r.agree ? "agree" : "differ"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {shown < rows.length - 1 && (
        <button type="button" class="btn btn-primary" onClick={() => setShown(shown + 1)}>Next step</button>
      )}
      {shown === rows.length - 1 && last && (
        <PredictButton
          prompt={`The last step is ${showStep(last.step)}, an item already in the list [${(beforeLast?.real ?? []).join(", ")}]. The model moves it to the front. What will the real list show?`}
          label="Play the last step"
          onReveal={() => setShown(rows.length)}
        />
      )}
      {shown === rows.length && last && (
        <p class="stp-done">
          The real list stays <code>[{last.real.join(", ")}]</code>, while the model gives <code>[{last.model.join(", ")}]</code>: viewing an item already in the list does not move it to the front. {rows.length} steps were enough to show it.
        </p>
      )}
    </div>
  )
}
